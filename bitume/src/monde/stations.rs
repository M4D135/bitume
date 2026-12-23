//! Stations de la Route sans fin : potences, garage et peinture. Portage de route/Stations.hpp.
use super::calcul::{Calcul, HAUT, V3, longueur, max, min};
use super::piste::{Circuit, StationRoute};
use super::{Lot, Monde, Sol};
use ferro_rendu::V4;
use std::f32::consts::FRAC_PI_8;
use std::marker::PhantomData;

// Pigments et emprises de src/equipe-stands.js, construireDecors.
const ACIER: V3 = V3::new(0.37, 0.42, 0.45);
const ANTHRACITE: V3 = V3::new(0.085, 0.10, 0.12);
const GOMME: V3 = V3::new(0.075, 0.077, 0.081);
const IVOIRE: V3 = V3::new(0.85, 0.85, 0.77);
const ATELIER: V3 = V3::new(0.045, 0.20, 0.24);
const ORANGE: V3 = V3::new(0.94, 0.35, 0.095);
const ROUGE: V3 = V3::new(0.96, 0.075, 0.045);
const VERT: V3 = V3::new(0.12, 0.97, 0.35);
const LAMPE: V3 = V3::new(1., 0.62, 0.12);

/// Volumes ajoutés au sol dans un repère local. La matière 5 lit le pigment linéaire et
/// l'émission de chaque sommet. Seuls les premiers volumes du lot vont aussi dans PhysX.
pub struct Ouvrage<'m, C> {
    monde: &'m mut Monde,
    pub origine: V3,
    /// Avant, haut et droite.
    pub axes: [V3; 3],
    pub debut: usize,
    pub solides: usize,
    calcul: PhantomData<C>,
}
impl<'m, C: Calcul> Ouvrage<'m, C> {
    pub fn nouveau(monde: &'m mut Monde, origine: V3, axes: [V3; 3]) -> Self {
        Self {
            debut: monde.sol.len(),
            monde,
            origine,
            axes,
            solides: 0,
            calcul: PhantomData,
        }
    }
    fn point(&self, p: V3) -> V3 {
        let [a, h, d] = self.axes;
        C::plus(C::plus(C::plus(self.origine, a, p.x), h, p.y), d, p.z)
    }
    pub fn sommet(&mut self, p: V3, n: V3, teinte: V3, lumiere: f32) {
        self.monde.sol.push(Sol {
            p: p.avec(teinte.x),
            n: n.avec(teinte.y),
            c: V4([5., teinte.z, 0., lumiere]),
        });
    }
    fn face(&mut self, centre: V3, u: V3, v: V3, normale: V3, teinte: V3, lumiere: f32) {
        let (a, b) = (centre - u - v, centre + u + v);
        for p in [a, centre + u - v, b, a, b, centre - u + v] {
            self.sommet(p, normale, teinte, lumiere);
        }
    }
    pub fn bloc(&mut self, p: V3, taille: V3, teinte: V3, lumiere: f32) {
        let c = self.point(p);
        let taille = [taille.x, taille.y, taille.z];
        for i in 0..3 {
            let (j, k) = ((i + 1) % 3, (i + 2) % 3);
            for sens in [-1f32, 1.] {
                let n = self.axes[i] * sens;
                self.face(
                    C::plus(c, n, taille[i] * 0.5),
                    self.axes[j] * (taille[j] * 0.5),
                    self.axes[k] * (taille[k] * 0.5 * sens),
                    n,
                    teinte,
                    lumiere,
                );
            }
        }
    }
    /// Seize pans. Un pneu garde un jour central et son flanc intérieur.
    pub fn cylindre(&mut self, p: V3, rayon: f32, hauteur: f32, teinte: V3, pneu: bool) {
        let [a, h, d] = self.axes;
        let haut = C::plus(self.point(p), h, hauteur * 0.5);
        let bas = C::moins(haut, h, hauteur);
        let demi = h * (hauteur * 0.5);
        let rayon_a = |i: i32| {
            let t = (i % 16) as f32 * FRAC_PI_8;
            C::plus(d * t.sin(), a, t.cos()) * rayon
        };
        let mut r = rayon_a(0);
        for i in 1..=16 {
            let s = rayon_a(i);
            let n = C::normaliser(r + s);
            self.face(
                (haut + bas + r + s) * 0.5,
                (s - r) * 0.5,
                demi,
                n,
                teinte,
                0.,
            );
            if pneu {
                for v in [r, s, s * 0.57, r, s * 0.57, r * 0.57] {
                    self.sommet(haut + v, h, teinte, 0.);
                }
                self.face(
                    C::plus(haut + bas, r + s, 0.57) * 0.5,
                    (s - r) * 0.285,
                    demi,
                    -n,
                    teinte * 0.45,
                    0.,
                );
            } else {
                for v in [haut, haut + s, haut + r] {
                    self.sommet(v, h, teinte, 0.);
                }
            }
            r = s;
        }
    }
    pub fn fin_solides(&mut self) {
        self.solides = self.monde.sol.len() - self.debut;
    }
    /// Range les volumes posés depuis `nouveau` dans un lot à leur enveloppe.
    pub fn terminer(self) {
        let monde = self.monde;
        let mut sommets = monde.sol[self.debut..].iter().map(|v| V3::de(v.p));
        let Some(premier) = sommets.next() else {
            return;
        };
        let (mini, maxi) = sommets.fold((premier, premier), |(m, n), p| {
            (C::mini(m, p), C::maxi(n, p))
        });
        monde.lots.push(Lot {
            centre: (mini + maxi) * 0.5,
            rayon: C::somme(longueur(maxi - mini), 0.5, 0.01),
            debut: self.debut,
            nb: monde.sol.len() - self.debut,
            arbres: monde.arbres.len(),
            prairie: monde.prairie.len(),
            solides: self.solides,
            ..Lot::default()
        });
    }
}

/// Grille 3 × 5 de src/signalisation-course.js.
pub fn lettre(c: char) -> [u8; 5] {
    match c {
        'P' => [6, 5, 6, 4, 4],
        'I' => [7, 2, 2, 2, 7],
        'T' => [7, 2, 2, 2, 2],
        'N' => [5, 7, 7, 7, 5],
        'O' => [2, 5, 5, 5, 2],
        'U' => [5, 5, 5, 5, 7],
        _ => [0; 5],
    }
}

/// Panneau d'entrée ou de sortie. La lecture reste de gauche à droite des deux côtés de la
/// route, même quand le bras pointe à gauche.
fn potence<C: Calcul>(monde: &mut Monde, c: &Circuit, st: &StationRoute, entree: bool) {
    let s = if entree { st.debut + 2. } else { st.fin - 2. };
    let p = c.position::<C>(s);
    let droit = p.droite();
    let avant = C::normaliser(C::croix(HAUT, droit));
    let mut m = Ouvrage::<C>::nouveau(monde, p.axe(), [avant, HAUT, droit]);
    let t = 2.
        / if entree {
            st.mur0 - st.debut
        } else {
            st.fin - st.mur1
        };
    let bord = st.cote * (6. - 1.6);
    let d = C::somme(st.d - bord, StationRoute::transition(t), bord);
    let large = max(
        C::somme(d, st.cote, st.demi),
        st.bord::<C>(s, p.demi_largeur),
    );
    let pied = st.cote * (large + 0.95);
    let v = V3::new;
    m.bloc(v(0., 2.66, pied), v(0.26, 5.32, 0.29), ACIER, 0.);
    m.fin_solides();
    m.bloc(v(0., 0.23, pied), v(0.56, 0.46, 0.56), ANTHRACITE, 0.);
    m.bloc(
        v(0., 5.09, (pied + d) * 0.5),
        v(0.25, 0.25, (pied - d).abs() + 0.27),
        ACIER,
        0.,
    );
    m.bloc(v(0., 4.83, d), v(0.32, 0.68, 2.4), ANTHRACITE, 0.);
    let (texte, feu) = if entree {
        ("PIT IN", LAMPE)
    } else {
        ("PIT OUT", VERT)
    };
    m.bloc(v(-0.17, 4.595, d), v(0.025, 0.042, 1.84), feu, 0.65);
    let dernier = (texte.len() - 1) as f32;
    for (i, signe) in texte.chars().enumerate() {
        let milieu = C::somme(C::somme(-0.5, dernier, i as f32), 0.29, d);
        for (j, ligne) in lettre(signe).into_iter().enumerate() {
            for k in (0..3).filter(|k| ligne & (4 >> k) != 0) {
                let centre = m.point(v(
                    -0.19,
                    C::somme(2. - j as f32, 0.07, 4.89),
                    C::somme(k as f32 - 1., 0.235 / 3., milieu),
                ));
                m.face(centre, droit * 0.03525, HAUT * 0.0315, -avant, IVOIRE, 0.6);
            }
        }
    }
    m.terminer();
}

fn garage<C: Calcul>(monde: &mut Monde, c: &Circuit, st: &StationRoute) {
    let sol = |x: f32| {
        let p = c.position::<C>(st.s_box + x);
        C::plus(p.axe(), p.droite(), st.d_box)
    };
    // Ossature d'un seul tenant, inclinée suivant la pente moyenne du box.
    let a = C::normaliser(sol(7.) - sol(-7.));
    let d = C::normaliser(C::croix(a, HAUT));
    let h = C::croix(d, a);
    let mut m = Ouvrage::<C>::nouveau(monde, sol(0.), [a, h, d * st.cote]);
    let v = V3::new;
    m.bloc(v(0., 1.74, 9.78), v(14.35, 3.48, 0.18), ANTHRACITE, 0.);
    for x in [-7., 7.] {
        m.bloc(v(x, 1.7, 8.52), v(0.18, 3.4, 2.62), ATELIER, 0.);
        for z in [3.65, 9.5] {
            m.bloc(v(x, 1.73, z), v(0.18, 3.46, 0.18), ACIER, 0.);
        }
    }
    m.fin_solides();
    m.bloc(
        v(0., -0.291, 6.54),
        v(14.4, 0.618, 6.82),
        v(0.32, 0.34, 0.34),
        0.,
    );
    m.bloc(v(0., 3.54, 6.45), v(14.6, 0.24, 7.), ATELIER, 0.);
    m.bloc(v(0., 3.54, 3.02), v(14.65, 0.32, 0.16), IVOIRE, 0.);
    m.bloc(v(0., 3.37, 3.), v(14.64, 0.075, 0.17), ORANGE, 0.);
    for x in [-4.7, 0., 4.7] {
        m.bloc(v(x, 3.32, 6.45), v(0.1, 0.19, 6.55), ACIER, 0.);
        m.bloc(v(x, 3.34, 4.35), v(2.4, 0.04, 0.12), IVOIRE, 0.75);
    }
    m.bloc(v(4.9, 3.53, 2.9), v(1.45, 0.42, 0.06), ATELIER, 0.);
    for x in [4.70, 5.08] {
        m.bloc(v(x, 3.54, 2.856), v(0.075, 0.28, 0.025), IVOIRE, 0.45);
    }
    // Établi, deux écrans de télémétrie, servantes et deux piles de pneus.
    m.bloc(v(0.45, 0.58, 8.7), v(4.35, 1.12, 0.92), ATELIER, 0.);
    m.bloc(v(0.45, 1.17, 8.7), v(4.5, 0.1, 1.04), ACIER, 0.);
    for x in [-0.65f32, 0.85] {
        m.bloc(v(x, 1.71, 8.94), v(1.25, 0.74, 0.15), ANTHRACITE, 0.);
        m.bloc(
            v(x, 1.71, 8.85),
            v(1.1, 0.58, 0.035),
            v(0.075, 0.32, 0.34),
            0.6,
        );
        for n in [0., 1., 2.] {
            m.bloc(
                v(x - 0.2, C::somme(n, 0.11, 1.55), 8.826),
                v(C::somme(n, 0.15, 0.36), 0.021, 0.015),
                IVOIRE,
                0.6,
            );
        }
    }
    for x in [-4.65f32, 4.4] {
        m.bloc(v(x, 0.58, 7.55), v(1.5, 0.9, 0.72), ORANGE, 0.);
        for j in [0., 1., 2.] {
            m.bloc(
                v(x, C::somme(0.22, j, 0.38), 7.17),
                v(1.23, 0.035, 0.04),
                ACIER,
                0.,
            );
        }
        for dx in [-0.53, 0.53] {
            m.bloc(v(x + dx, 0.14, 7.5), v(0.16, 0.22, 0.46), ANTHRACITE, 0.);
        }
    }
    for x in [-5.7, -4.7] {
        for n in [0., 1., 2.] {
            m.cylindre(v(x, C::somme(n, 0.29, 0.16), 8.86), 0.38, 0.28, GOMME, true);
        }
    }
    for x in [-2.4, -1.96] {
        m.cylindre(v(x, 0.48, 8.05), 0.145, 0.89, ROUGE, false);
        m.bloc(v(x, 0.98, 8.05), v(0.21, 0.12, 0.15), ACIER, 0.);
    }
    m.bloc(v(-0.85, 2.1, 4.), v(0.22, 4.2, 0.22), ACIER, 0.);
    m.bloc(v(-0.85, 4.05, 2.75), v(0.2, 0.22, 2.7), ACIER, 0.);
    m.cylindre(v(-0.85, 3.89, 1.53), 0.21, 0.33, ORANGE, false);
    m.terminer();
}

/// Ligne de rive de decor.js et quatre marques du box. Les extrémités suivent les points de
/// la nappe, également dans les raccords courbes.
fn peinture<C: Calcul>(monde: &mut Monde, c: &Circuit, st: &StationRoute) {
    let origine = c.position::<C>(st.s_box).axe();
    let mut m = Ouvrage::<C>::nouveau(monde, origine, [V3::default(), HAUT, V3::default()]);
    let mut bande = |[s0, s1]: [f32; 2], [d0, d1]: [f32; 2], largeur: f32, teinte, niveau| {
        let bords = |s: f32, d: f32| {
            let p = c.position::<C>(s);
            [-0.5, 0.5].map(|k| {
                let bord = C::plus(p.axe(), p.droite(), C::somme(k, largeur, d));
                C::plus(bord, HAUT, niveau)
            })
        };
        let (a, b) = (bords(s0, d0), bords(s1, d1));
        for p in [a[0], b[1], b[0], a[0], a[1], b[1]] {
            m.sommet(p, HAUT, teinte, 0.16);
        }
    };
    let rive = |s: f32| st.cote * (st.bord::<C>(s, c.position::<C>(s).demi_largeur) - 0.14);
    let pas = c.longueur / (c.points.len() as f32 - 1.);
    // Les arrêts sur un pas nul remplacent une boucle sans fin de l'original.
    let mut s = st.debut;
    while s < st.fin {
        let t = min(s + pas, st.fin);
        bande(
            [s, t],
            [rive(s), rive(t)],
            0.18,
            V3::new(0.90, 0.89, 0.83),
            0.02,
        );
        if t <= s {
            break;
        }
        s = t;
    }
    for signe in [-1f32, 1.] {
        let x = C::somme(2.65, signe, st.s_box);
        let d = C::somme(1.23, signe, st.d_box);
        bande([x - 0.065, x + 0.065], [st.d_box; 2], 2.58, IVOIRE, 0.035);
        let fin = st.s_box + 2.59;
        let mut s = st.s_box - 2.59;
        while s < fin {
            let t = min(s + pas, fin);
            bande([s, t], [d, d], 0.10, ORANGE, 0.035);
            if t <= s {
                break;
            }
            s = t;
        }
    }
    m.terminer();
}

pub fn installer<C: Calcul>(monde: &mut Monde, c: &Circuit) {
    for st in &c.stations {
        potence::<C>(monde, c, st, true);
        potence::<C>(monde, c, st, false);
        garage::<C>(monde, c, st);
        peinture::<C>(monde, c, st);
    }
}
