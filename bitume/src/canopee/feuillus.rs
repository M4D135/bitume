//! Chêne et hêtre.
use super::{Botanique, bout};
use crate::monde::calcul::{Calcul, borner, min};

struct Rameau {
    x: f32,
    y: f32,
    r: f32,
    jour: f32,
}
impl<C: Calcul> Botanique<C> {
    pub(super) fn feuillu(&mut self, hetre: bool) {
        let s = C::somme;
        let choisir = |a: f32, b: f32| if hetre { a } else { b };
        let (pied, axe, bas) = (
            choisir(361., 512.),
            choisir(447., 502.),
            choisir(346., 196.),
        );
        let r = choisir(21., 34.);
        self.bois(bout(pied, -5., r * 1.28), bout(pied - 2., 52., r), 0.41, 0.);
        self.bois(bout(pied - 2., 52., r), bout(axe, bas, r * 0.79), 0.40, 0.);
        let mut frondes = Vec::with_capacity(14 * 8);
        // La flèche, les fourches dominantes puis les branches latérales.
        for k in 0..14 {
            let h = k as f32 / 13.;
            let signe = if k & 1 != 0 { 1. } else { -1. };
            let px = s(0.5 - h, 18., axe);
            let py = s(choisir(290., 257.), h, bas);
            let arrivee = s(50., self.ecart(), s(898. - bas, s(0.85, h, 0.15), bas));
            let amplitude = min(350., 385. * s(-h, h, 1.).sqrt());
            let centre = s(choisir(58., -31.), h, 500.);
            let etendue = s(0.31, self.hasard(), 0.63);
            let (xx, yy) = if k == 13 {
                (centre, 905.)
            } else {
                (s(signe * amplitude, etendue, centre), arrivee)
            };
            let mx = s(32., self.ecart(), s(0.44, xx - px, px));
            let my = s(47., self.ecart(), s(0.52, yy - py, py));
            let rayon = r * s(-0.23, h, 0.44);
            if k == 0 {
                let cime = bout(axe - 10., bas + choisir(300., 268.), 6.);
                self.bois(bout(axe, bas, r * 0.79), cime, 0.29, 0.);
            }
            // Deux fourches basses du hêtre se projetaient en traits parallèles. Chacune a son port
            // sans déplacer les extrémités ni changer les tirages de la couronne.
            let fleche = match (hetre, k) {
                (true, 1) => -8.,
                (true, 3) => 24.,
                _ => 0.,
            };
            let coude = bout(mx, my, rayon * 0.53);
            self.bois(bout(px, py, rayon), coude, 0.31, fleche);
            self.bois(coude, bout(xx, yy, 1.9), 0.30, 0.);
            for i in 0..8 {
                let t = s(0.9, self.hasard(), 0.1);
                let (u, v) = (s(xx - mx, t, mx), s(yy - my, t, my));
                let (sinus, cosinus) = C::sinus_cosinus(s(self.hasard(), 3.52, -0.23));
                let dist = s(self.hasard(), 92., 39.);
                let cx = borner(s(cosinus, dist, u), 119., 902.);
                let mut cy = borner(s(sinus, dist, v), bas + 73., 901.);
                if cy > 892. {
                    cy = s(-self.hasard(), 46., cy);
                }
                if k == 13 && i == 7 {
                    cy = 909.;
                }
                self.bois(bout(u, v, 3.8), bout(cx, cy, 1.1), 0.32, 0.);
                let rayon = s(self.hasard(), 40., choisir(45., 50.));
                let jour = 0.28 + 0.24 * cy / 1024. + 0.13 * cx / 1024.;
                frondes.push(Rameau {
                    x: cx,
                    y: cy,
                    r: rayon,
                    jour: s(0.31, self.ecart(), jour),
                });
            }
        }
        for f in &frondes {
            self.bouquet(f.x, f.y, f.r, f.jour);
        }
        if hetre {
            // Les jeunes pousses s'insèrent entre les deux branches et retombent devant le bois, en
            // gardant du ciel près de la fourche.
            self.bois(bout(492., 370., 3.8), bout(527., 423., 1.1), 0.42, 6.);
            self.bois(bout(561., 387., 3.1), bout(600., 361., 1.1), 0.39, -3.);
            self.bois(bout(509., 448., 4.2), bout(496., 497., 1.3), 0.34, 5.);
            self.bouquet(523., 426., 46., 0.42);
            self.bouquet(596., 373., 40., 0.38);
            self.bouquet(560., 396., 37., 0.46);
            self.bouquet(489., 480., 37., 0.43);
        }
    }
}
