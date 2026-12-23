//! Silhouettes des quatre essences, portage de Canopee.hpp.
//!
//! Une graine par essence, dans un carré de 1024 unités, racines en bas. Les coordonnées et la
//! lumière ne dépendent pas de la résolution. Le dessin se fait à la création de la texture, jamais
//! en course. La réduction par CoreGraphics ou Direct2D et les mipmaps restent à l'hôte.
mod epicea;
mod feuillus;
mod noisetier;

use crate::monde::calcul::{Calcul, Natif, borner, max, min};
use std::marker::PhantomData;

#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum Essence {
    Chene,
    Hetre,
    Epicea,
    Noisetier,
}
/// Dans l'ordre des couches de la texture.
pub const ESSENCES: [Essence; 4] = [
    Essence::Chene,
    Essence::Hetre,
    Essence::Epicea,
    Essence::Noisetier,
];
/// Côté de la texture des forêts : 512, 1024 ou 2048 selon la végétation.
pub fn cote_atlas(vegetation: u32) -> usize {
    512 << vegetation.min(2)
}

/// Dessine une essence dans un carré de `cote` pixels RGBA, une ligne après l'autre.
pub fn dessiner<C: Calcul>(cote: usize, essence: Essence) -> Vec<u32> {
    let graine = 34937 + essence as u32 * 53781;
    let mut arbre = Botanique::<C>::nouvelle(cote, graine);
    match essence {
        Essence::Chene => arbre.feuillu(false),
        Essence::Hetre => arbre.feuillu(true),
        Essence::Epicea => arbre.epicea(),
        Essence::Noisetier => arbre.noisetier(),
    }
    arbre.pixels
}

fn pigment<C: Calcul>(limbe: bool, k: f32) -> u32 {
    let k = borner(k, 0.02, 1.);
    let [r, v, b] = if limbe {
        [(185., 14.), (202., 27.), (71., 7.)]
    } else {
        [(163., 13.), (142., 10.), (123., 9.)]
    }
    .map(|(pente, base)| C::somme(pente, k, base) as u32);
    0xff000000 | b << 16 | v << 8 | r
}
/// Lumière bornée des essences dessinées feuille à feuille.
fn lueur(v: f32) -> f32 {
    borner(v, 0.10, 1.)
}
/// Pixels couverts par l'intervalle, dans l'image.
fn bornes(bas: f32, haut: f32, cote: i32) -> std::ops::Range<i32> {
    (bas as i32).max(0)..(haut as i32).min(cote - 1) + 1
}

/// Crayon d'une silhouette. `C` choisit les arrondis du client Mac ou du client Windows.
pub struct Botanique<C: Calcul = Natif> {
    cote: i32,
    /// Pixels par unité de dessin.
    e: f32,
    pub pixels: Vec<u32>,
    pub etat: u32,
    calcul: PhantomData<C>,
}
/// Trait effilé : une extrémité et son rayon.
#[derive(Clone, Copy)]
pub struct Bout {
    pub x: f32,
    pub y: f32,
    pub r: f32,
}
pub fn bout(x: f32, y: f32, r: f32) -> Bout {
    Bout { x, y, r }
}
impl<C: Calcul> Botanique<C> {
    pub fn nouvelle(cote: usize, graine: u32) -> Self {
        Self {
            cote: cote as i32,
            e: cote as f32 / 1024.,
            pixels: vec![0; cote * cote],
            etat: graine,
            calcul: PhantomData,
        }
    }
    fn hasard(&mut self) -> f32 {
        self.etat = self.etat.wrapping_mul(1664525).wrapping_add(1013904223);
        (self.etat >> 8) as f32 * (1. / 16777216.)
    }
    /// Tirage centré, entre -0,5 et 0,5.
    fn ecart(&mut self) -> f32 {
        self.hasard() - 0.5
    }
    fn poser(&mut self, i: i32, j: i32, couleur: u32) {
        let k = (self.cote - 1 - j) as usize * self.cote as usize + i as usize;
        if let Some(p) = self.pixels.get_mut(k) {
            *p = couleur;
        }
    }
    pub fn tige(&mut self, pied: Bout, cime: Bout, lumiere: f32) {
        let s = C::somme;
        let [x, y, r, a, b, f] =
            [pied.x, pied.y, pied.r, cime.x, cime.y, cime.r].map(|v| v * self.e);
        let (dx, dy) = (a - x, b - y);
        let inverse = 1. / max(0.01, s(dx, dx, dy * dy));
        let m = max(max(0.61, r), f);
        for j in bornes(min(y, b) - m, max(y, b) + m, self.cote) {
            for i in bornes(min(x, a) - m, max(x, a) + m, self.cote) {
                let (u, v) = (i as f32 + 0.5 - x, j as f32 + 0.5 - y);
                let t = borner(s(u, dx, v * dy) * inverse, 0., 1.);
                let (l, h) = (s(-t, dx, u), s(-t, dy, v));
                let d = max(0.55, s(f - r, t, r));
                if s(l, l, h * h) > d * d {
                    continue;
                }
                // Une ride verticale, éclairée du côté droit du tronc.
                let mut cle = (i as u32)
                    .wrapping_mul(0xd734d39d)
                    .wrapping_add((j as u32 / 14).wrapping_mul(0x4a37a4c9));
                cle ^= cle >> 15;
                cle = cle.wrapping_mul(0x846ca68b);
                let relief = s(0.37, l / d, 0.61) + 0.68 * (cle >> 24) as f32 / 255.;
                self.poser(i, j, pigment::<C>(false, lumiere * relief));
            }
        }
    }
    /// Ellipse inclinée, plus sombre d'un côté de la nervure.
    pub fn feuille(&mut self, x: f32, y: f32, rayon: f32, longueur: f32, angle: f32, lumiere: f32) {
        let (x, y) = (x * self.e, y * self.e);
        let r = max(0.40, self.e * rayon);
        let l = max(0.45, self.e * longueur);
        let (sn, cs) = C::sinus_cosinus(angle);
        let a = (l * cs).abs() + (r * sn).abs();
        let b = (l * sn).abs() + (r * cs).abs();
        let (il, ir) = (1. / l, 1. / r);
        let clair = pigment::<C>(true, lumiere);
        let sombre = pigment::<C>(true, 0.73 * lumiere);
        for j in bornes(y - b, y + b, self.cote) {
            for i in bornes(x - a, x + a, self.cote) {
                let (u, v) = (i as f32 + 0.5 - x, j as f32 + 0.5 - y);
                let p = C::somme(u, cs, v * sn) * il;
                let q = C::somme(v, cs, -(u * sn)) * ir;
                if C::somme(p, p, q * q) <= 1. {
                    self.poser(i, j, if q > 0. { clair } else { sombre });
                }
            }
        }
    }
    /// Une charpentière rejoint une position cible en déviant à chaque nœud.
    pub fn bois(&mut self, pied: Bout, cime: Bout, teinte: f32, fleche: f32) {
        let s = C::somme;
        let n = (((cime.x - pied.x).hypot(cime.y - pied.y) / 14.) as i32).max(2);
        let mut ici = pied;
        for i in 1..=n {
            let t = i as f32 / n as f32;
            let d = if i == n { 0. } else { s(0.21, pied.r, 1.6) };
            let u = s(d, self.ecart(), s(cime.x - pied.x, t, pied.x));
            let v = s(d, self.ecart(), s(cime.y - pied.y, t, pied.y));
            let v = s(4. * t * (1. - t), fleche, v);
            let suite = bout(u, v, s(cime.r - pied.r, t, pied.r));
            self.tige(ici, suite, teinte);
            ici = suite;
        }
    }
    /// Amas orientés différemment, avec des jours entre les pousses.
    pub fn bouquet(&mut self, x: f32, y: f32, r: f32, soleil: f32) {
        let s = C::somme;
        let n = s(r, 0.20, 8.) as i32;
        #[expect(clippy::approx_constant)]
        let phase = self.hasard() * 6.28;
        for j in 0..n {
            let (sinus, cosinus) = C::sinus_cosinus(s(j as f32, 2.39996, phase));
            let d = self.hasard().sqrt();
            let u = s(cosinus * r, d, x);
            let v = s(sinus * r * d, 0.82, y);
            let l = r * s(self.hasard(), 0.34, 0.14);
            let niveau = soleil * s(0.21, cosinus, s(0.28, sinus, s(0.40, self.hasard(), 0.62)));
            for _ in 0..57 {
                #[expect(clippy::approx_constant)]
                let w = self.hasard() * 6.283;
                let rayon = self.hasard().sqrt();
                let (sinus, cosinus) = C::sinus_cosinus(w);
                let (p, q) = (rayon * cosinus, rayon * sinus);
                let taille = s(self.hasard(), 2.9, 1.1);
                let c = s(
                    niveau,
                    s(0.25, p, s(0.37, q, s(0.62, self.hasard(), 0.61))),
                    0.02,
                );
                let angle = w + self.hasard();
                self.feuille(
                    s(l, p, u),
                    s(l * q, 0.85, v),
                    taille * 0.64,
                    taille * 1.63,
                    angle,
                    c,
                );
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::monde::calcul::{Mac, Windows};

    #[test]
    fn silhouettes_enracinees() {
        for essence in ESSENCES {
            let pixels = dessiner::<Mac>(128, essence);
            // Un pied au bas de l'image, du feuillage au milieu, du ciel dans les coins.
            assert!(pixels[127 * 128..].iter().any(|&p| p != 0));
            assert!(
                pixels[40 * 128..60 * 128]
                    .iter()
                    .filter(|&&p| p != 0)
                    .count()
                    > 200
            );
            assert_eq!((pixels[0], pixels[127]), (0, 0));
            assert!(pixels.iter().all(|&p| p == 0 || p >> 24 == 255));
        }
    }
    #[test]
    fn tailles_extremes() {
        assert!(dessiner::<Windows>(0, Essence::Chene).is_empty());
        for essence in ESSENCES {
            assert_eq!(dessiner::<Windows>(1, essence).len(), 1);
        }
        let mut b = Botanique::<Mac>::nouvelle(8, 1);
        b.tige(bout(f32::NAN, 0., 1.), bout(1e30, -1e30, 0.), 1.);
        b.feuille(1e30, 0., 3., 3., 0., 1.);
        assert_eq!((cote_atlas(0), cote_atlas(9)), (512, 2048));
    }
}
