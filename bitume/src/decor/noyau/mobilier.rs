//! Mobilier du bord de piste : glissières, murets des stands, repères de freinage, pneus, postes et départ.
use super::super::batiments::{Maison, Site};
use super::super::calcul::{Vecteur, base, inclinaison};
use super::super::objet::{EmpriseStand, Repere};
use super::super::{Cadre, Lot, Objet, angles, cadre, hauteur_route, ovale};
use super::lots::{Chantier, boite, cylindre};
use super::outils::{bruit, cadre_ouvrage, cap_rot, graine, point_plan};
use super::reperes::{Reperes, distance};
use super::themes::{ASPHALTE, BETON, GALVANISE, publicite_tole};
use crate::bords;
use crate::circuit::{Parcours, arrondi, max, min, signe};
use crate::couverts;
use crate::virages::{RAYON_SERRE, Virage};
use std::f64::consts::PI;

/// Lisse de l'extérieur d'un virage serré, où le jeu pose ses diodes.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Rail {
    /// Rang de la lisse dans la réserve d'objets.
    pub rail: u32,
    pub haut: Vecteur,
    pub s: f64,
    pub cote: f64,
    pub longueur: f64,
}
/// Feux du portique de départ.
#[derive(Clone, Debug, Default, PartialEq)]
pub struct Portique {
    pub cap: f64,
    pub feux: Vec<Vecteur>,
}

/// Sens du virage serré qui couvre chaque échantillon, zéro ailleurs.
fn sens_des_virages(c: &Parcours, virages: &[Virage]) -> Vec<f64> {
    let mut sens = vec![0.; c.n];
    for v in virages.iter().filter(|v| v.difficulte >= 2) {
        let debut = arrondi(v.debut / c.pas) as i64;
        let fin = ((v.debut + v.longueur) / c.pas - 1e-8).ceil() as i64;
        for j in debut..fin {
            // Un indice négatif n'écrit rien, comme dans l'original.
            if let Ok(j) = usize::try_from(j) {
                sens[j % c.n] = v.sens;
            }
        }
    }
    sens
}

impl<'a> Chantier<'_, 'a> {
    /// Glissières à double lisse, ou mur de l'ovale, et leurs panneaux.
    pub fn glissieres(
        &mut self,
        virages: &[Virage],
        reperes: Option<&Reperes>,
        plan: &bords::Plan,
        est_ovale: bool,
    ) -> Vec<Rail> {
        let (c, m) = (self.c, self.m);
        let couverts = couverts_du(c);
        let sens = sens_des_virages(c, virages);
        let pas = if c.ouvert { 2 } else { 4 };
        let fin = if c.ouvert {
            c.n.saturating_sub(pas)
        } else {
            c.n
        };
        let mut rails = Vec::new();
        for i in (0..fin).step_by(pas) {
            let s = i as f64 * c.pas;
            if couverts::dans_tunnel(c.longueur, &couverts, s, 6.) {
                continue;
            }
            let milieu_s = (i + pas / 2) as f64 * c.pas;
            if let Some(x) = &c.croisement
                && ((milieu_s - x.haut).abs() < 35. || (milieu_s - x.bas).abs() < 35.)
            {
                continue;
            }
            let virage = sens[(i + pas / 2) % c.n];
            let courbure = if virage == 0. {
                0.
            } else {
                (0..pas).fold(0., |somme, j| somme + c.courbure[(i + j) % c.n])
            };
            let led = if virage != 0. && virage * courbure >= pas as f64 / RAYON_SERRE {
                -virage
            } else {
                0.
            };
            let (f0, f1) = (cadre(c, i as i64), cadre(c, (i + pas) as i64));
            for cote in [-1., 1.] {
                let pied = |f: &Cadre| {
                    let l = self.limite(cote, f.i);
                    point_plan(f, cote * l, self.pied_glissiere(f, cote, l))
                };
                let (p0, p1) = (pied(&f0), pied(&f1));
                let dir = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]];
                let longueur = m.hypot3(dir[0], dir[1], dir[2]);
                let axes = base(m, dir, [0., 1., 0.]);
                let rot = angles(m, axes);
                let [_, haut, droite] = axes;
                let milieu = std::array::from_fn(|k| (p0[k] + p1[k]) / 2.);
                let rail = |rail| Rail {
                    rail,
                    haut,
                    s: f0.s,
                    cote,
                    longueur,
                };
                if est_ovale && cote > 0. {
                    let modules = ovale::mur(milieu, longueur, rot, haut, droite, f0.s);
                    let lot = Lot::repris(modules.to_vec(), 2, milieu[0], milieu[2]);
                    let rangs = self.ajouter(lot);
                    if cote == led {
                        rails.push(rail(rangs[0][0]));
                    }
                    continue;
                }
                let garde = c.pas * pas as f64;
                if let Some(v) = c.stands.as_ref().filter(|_| est_ovale)
                    && f0.s < v.fin + garde
                    && f0.s + garde > v.debut - garde
                {
                    continue;
                }
                let mut lot = Lot {
                    x: milieu[0],
                    z: milieu[2],
                    ..Lot::default()
                };
                // Le zinc fonce et rouille par tronçons.
                let patine = if self.organique {
                    0.80 + 0.30 * bruit(f0.s / 29., 31., graine(c) + 1061.)
                } else {
                    1.
                };
                let mut lisse = Objet {
                    detail: Some(1.),
                    ..boite(
                        [milieu[0], milieu[1] + 0.62, milieu[2]],
                        [longueur + 0.25, 0.34, 0.07],
                        rot,
                        GALVANISE,
                        [0.74 * patine, 0.76 * patine * 0.99, 0.78 * patine * 0.95],
                    )
                }
                .solide("glissiere");
                let poteau = Objet {
                    detail: Some(2.),
                    ..boite(
                        [p0[0], p0[1] + 0.4, p0[2]],
                        [0.09, 0.8, 0.09],
                        rot,
                        GALVANISE,
                        [0.5 * patine, 0.52 * patine * 0.97, 0.54 * patine * 0.92],
                    )
                }
                .solide("poteau-glissiere");
                if reperes.is_some_and(|r| r.glissieres[f0.i] == cote) {
                    let vif = (f0.s / 16.).floor() % 2. != 0.;
                    lisse.couleur = match (self.organique, vif) {
                        (true, true) => [0.60, 0.045, 0.04],
                        (true, false) => [0.82, 0.82, 0.76],
                        (false, true) => [0.82, 0.025, 0.02],
                        (false, false) => [0.98, 0.99, 0.96],
                    };
                    lisse.repere = Some(Repere {
                        s: f0.s,
                        cote,
                        ..Repere::vide("glissiere")
                    });
                }
                // Le hasard des panneaux se tire avant de savoir si la glissière cède la place à un parapet.
                let panneaux = self.panneaux(&f0, i / pas, milieu, longueur, rot, droite, cote);
                let remplacee = bords::sans_glissiere(plan, c.n, c.pas, i as i64, cote);
                if !remplacee {
                    lot.poser(lisse, true);
                    lot.poser(poteau, false);
                }
                if let Some([tole, bande]) = panneaux {
                    lot.poser(tole, true);
                    lot.poser(bande, false);
                }
                let rangs = self.ajouter(lot);
                if !remplacee && cote == led {
                    rails.push(rail(rangs[0][0]));
                }
            }
        }
        rails
    }
    /// Altitude de l'accotement au pied de la glissière, remontée par la butte d'un virage relevé.
    fn pied_glissiere(&self, f: &Cadre, cote: f64, l: f64) -> f64 {
        let (m, w) = (self.m, self.w);
        let bord = hauteur_route(m, f, cote * w, w);
        let pente = -cote * m.tan(f.devers);
        if !(cote > 0. && f.devers.abs() > 0.12 && pente > 0.) {
            return bord - 0.02 * (l - w - 1.2);
        }
        let butte = min(0.85, 1.2 * pente * 0.75);
        bord - 0.015 + butte + min(0.55, 0.35 * pente * min(2.2, max(0., l - w - 1.2)))
    }
    /// Panneau publicitaire et sa bande, une fois sur neuf dans les droites.
    #[expect(clippy::too_many_arguments, reason = "pose d'un tronçon de glissière")]
    fn panneaux(
        &mut self,
        f: &Cadre,
        rang: usize,
        milieu: Vecteur,
        longueur: f64,
        rot: Vecteur,
        droite: Vecteur,
        cote: f64,
    ) -> Option<[Objet; 2]> {
        if self.c.id == "marseille"
            || !(f.k.abs() < 1. / 500.)
            || rang % 9 != 4
            || !(self.hasard.tirer() < 0.7)
        {
            return None;
        }
        let mat = if self.organique { 24.125 } else { 16. };
        let [tole, bande] = [(); 2].map(|()| {
            let rang = (self.hasard.tirer() * 8.).floor() as usize;
            publicite_tole(rang, self.organique)
        });
        let p = [
            milieu[0] - droite[0] * cote * 0.18,
            milieu[1] + 1.25,
            milieu[2] - droite[2] * cote * 0.18,
        ];
        let devant = [
            p[0] - droite[0] * cote * 0.04,
            p[1] + 0.12,
            p[2] - droite[2] * cote * 0.04,
        ];
        Some([
            boite(p, [longueur * 0.9, 0.9, 0.06], rot, mat, tole).solide("publicite"),
            boite(devant, [longueur * 0.55, 0.26, 0.03], rot, mat, bande),
        ])
    }

    /// Muret de séparation et ligne de rive des raccords de la voie des stands.
    pub fn murets_stands(&mut self) {
        let c = self.c;
        let Some(v) = &c.stands else {
            return;
        };
        let mut s = v.mur0;
        while s < v.mur1 {
            let fin = min(s + 4., v.mur1);
            self.section([s, fin], [v.d_mur; 2], true);
            s += 4.;
        }
        let cote = if v.cote < 0. { -1. } else { 1. };
        let mut s = v.debut;
        while s < v.fin {
            let fin = min(s + 4., v.fin);
            let d = [s, fin].map(|s| cote * (c.bord_stands(s, cote) - 0.14));
            self.section([s, fin], d, false);
            s += 4.;
        }
    }
    fn section(&mut self, s: [f64; 2], d: [f64; 2], muret: bool) {
        let (c, m, w) = (self.c, self.m, self.w);
        let (largeur, haut, niveau, couleur) = if muret {
            (0.42, 1.02, 0.51, [0.77, 0.76, 0.70])
        } else {
            (0.18, 0.012, 0.014, [0.90, 0.89, 0.83])
        };
        let [a, b] = [0, 1].map(|k| {
            let f = cadre_ouvrage(c, s[k] / c.pas);
            point_plan(&f, d[k], hauteur_route(m, &f, d[k], w) + niveau)
        });
        let axe = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
        let mut o = boite(
            std::array::from_fn(|k| (a[k] + b[k]) / 2.),
            [m.hypot3(axe[0], axe[1], axe[2]) + 0.015, haut, largeur],
            inclinaison(m, axe),
            if muret { BETON } else { 14.25 },
            couleur,
        );
        if muret {
            o.collision = Some("muret");
            o.emprise_stand = Some(EmpriseStand {
                angle: m.atan2(axe[2], axe[0]),
                ymin: min(a[1], b[1]) - haut / 2.,
                ymax: max(a[1], b[1]) + haut / 2.,
            });
        }
        let (x, z) = (o.p[0], o.p[2]);
        let rangs = self.ajouter(Lot::repris(vec![o], 1, x, z));
        self.admis.extend(&rangs[0]);
    }

    /// Repères de freinage à barres et murs de pneus des virages serrés.
    pub fn virages_serres(&mut self, reperes: Option<&Reperes>, est_ovale: bool) {
        let c = self.c;
        let n = c.n as i64;
        let courbure = |i: i64| c.courbure.lire(i.rem_euclid(n.max(1)) as usize);
        let mut dernier = None;
        for i in 0..n {
            let k = courbure(i).abs();
            if !(k > 1. / 95. && k >= courbure(i + 1).abs() && k >= courbure(i - 1).abs())
                || dernier.is_some_and(|d| i - d <= 60)
            {
                continue;
            }
            dernier = Some(i);
            let ext = -signe(courbure(i));
            let mut entree = i;
            while courbure(entree - 1).abs() > 1. / 400. && i - entree < 60 {
                entree -= 1;
            }
            let annonce = reperes.is_some_and(|r| {
                let couvre = |q: &Virage| distance(c, q.debut, i as f64 * c.pas) <= q.longueur;
                r.virages.iter().any(couvre)
            });
            if !annonce {
                for (metres, barres) in [(150., 3), (100., 2), (50., 1)] {
                    let place = arrondi((entree as f64 * c.pas - metres) / c.pas) as i64;
                    self.repere_freinage(place, ext, barres);
                }
            }
            if !est_ovale {
                for j in (-8..=14).step_by(2) {
                    self.pneus(i + j, ext);
                }
            }
        }
    }
    fn repere_freinage(&mut self, place: i64, ext: f64, barres: u32) {
        let (m, w) = (self.m, self.w);
        let f = cadre(self.c, place);
        let p = point_plan(&f, ext * (w + 3.2), hauteur_route(m, &f, ext * w, w));
        let rot = cap_rot(f.a);
        let (mat, couleur) = if self.organique {
            (24.125, [0.78, 0.77, 0.72])
        } else {
            (16., [0.93, 0.93, 0.9])
        };
        let mut lot = Lot {
            x: p[0],
            z: p[2],
            ..Lot::default()
        };
        lot.poser(
            boite(
                [p[0], p[1] + 1.3, p[2]],
                [0.08, 1.5, 1.2],
                rot,
                mat,
                couleur,
            )
            .solide("repere-freinage"),
            true,
        );
        lot.poser(
            cylindre([p[0], p[1] + 0.3, p[2]], [0.08, 0.6, 0.08], 0.375, [0.5; 3])
                .solide("repere-freinage"),
            false,
        );
        for b in 0..barres {
            let p = [
                p[0] - f.t[0] * 0.05,
                p[1] + 0.85 + f64::from(b) * 0.38,
                p[2] - f.t[2] * 0.05,
            ];
            lot.poser(
                boite(p, [0.03, 0.18, 1.0], rot, 16., [0.07, 0.07, 0.08]),
                false,
            );
        }
        self.ajouter(lot);
    }
    /// Pile de pneus devant la glissière, jamais dans la zone de roulement d'une route ouverte.
    fn pneus(&mut self, place: i64, ext: f64) {
        let (m, w) = (self.m, self.w);
        let f = cadre(self.c, place);
        let l = self.limite(ext, f.i) - 0.8;
        if self.c.ouvert && l < w + 2.4 {
            return;
        }
        let bord = hauteur_route(m, &f, ext * w, w) - 0.02 * (l - w);
        let mut objets = Vec::new();
        for etage in 0..3 {
            let p = point_plan(&f, ext * (l - 0.1), bord + 0.14 + f64::from(etage) * 0.27);
            let noir = [0.05, 0.05, 0.055];
            let voisin = [p[0] + f.t[0] * 0.8, p[1], p[2] + f.t[2] * 0.8];
            let blanc = if etage == 2 { [0.9, 0.9, 0.88] } else { noir };
            for (p, couleur) in [(p, noir), (voisin, blanc)] {
                objets.push(Objet {
                    detail: Some(2.),
                    ..cylindre(p, [0.74, 0.26, 0.74], 7., couleur).heurtable("pneus")
                });
            }
        }
        let [x, _, z] = objets[0].p;
        self.ajouter(Lot::repris(objets, 0, x, z));
    }

    /// Postes de commissaires, en alternance de côté.
    pub fn postes(&mut self, mut maisons: Option<&mut Vec<Maison<'a>>>) {
        let c = self.c;
        let (mut k, mut s) = (0_u32, 220.);
        while s < c.longueur - 150. {
            let cote = if k % 2 == 1 { 1. } else { -1. };
            if let Some((f, p)) = self.place_poste(s, cote) {
                self.poste(&f, p, cote, maisons.as_deref_mut());
            }
            k += 1;
            s = s + 380. + self.hasard.tirer() * 160.;
        }
    }
    /// Première place dégagée autour de `s` : au croisement, le bord d'une branche tombe sur l'autre.
    fn place_poste(&self, s: f64, cote: f64) -> Option<(Cadre, Vecteur)> {
        let (c, w) = (self.c, self.w);
        [0., -40., 40., -80., 80.].iter().find_map(|deplacement| {
            let candidat = s + deplacement;
            if c.ouvert && (candidat < 0. || candidat > c.longueur) {
                return None;
            }
            let f = cadre(c, arrondi(candidat / c.pas) as i64);
            let p = point_plan(&f, cote * (self.limite(cote, f.i) + 5.4), 0.);
            let q = self.index.interroger(p[0], p[2], w + 4.);
            let libre = !(q.d < w + 2.2) && !self.dans_reserve(p[0], p[2], 2.1);
            libre.then_some((f, p))
        })
    }
    fn poste(
        &mut self,
        f: &Cadre,
        mut p: Vecteur,
        cote: f64,
        maisons: Option<&mut Vec<Maison<'a>>>,
    ) {
        let rot = cap_rot(f.a);
        let (mut bas, mut haut) = (f64::INFINITY, f64::NEG_INFINITY);
        for dx in [-1.2, 0., 1.2] {
            for dz in [-1.1, 0., 1.1] {
                let h = self.terrain.sol_rendu(
                    p[0] + f.t[0] * dx + f.r[0] * dz,
                    p[2] + f.t[2] * dx + f.r[2] * dz,
                );
                (bas, haut) = (min(bas, h), max(haut, h));
            }
        }
        p[1] = haut + 0.035;
        let [x, y, z] = p;
        let objets = vec![
            Objet {
                fondation: true,
                ..boite(
                    [x, (bas - 0.12 + y) / 2., z],
                    [2.4, y - bas + 0.12, 2.2],
                    rot,
                    BETON,
                    [0.39, 0.38, 0.34],
                )
                .heurtable("fondation-commissaires")
            },
            boite(
                [x, y + 1.1, z],
                [2.2, 2.2, 2.],
                rot,
                13.6,
                [0.92, 0.9, 0.84],
            )
            .heurtable("cabane"),
            boite(
                [x, y + 2.3, z],
                [2.6, 0.2, 2.4],
                rot,
                16.,
                [0.9, 0.42, 0.06],
            )
            .heurtable("toit"),
            cylindre([x + 1.3, y + 2.2, z], [0.05, 4.4, 0.05], 0.375, [0.6; 3]).heurtable("pilier"),
            boite(
                [x + 1.3, y + 4.0, z + 0.45],
                [0.02, 0.55, 0.8],
                rot,
                16.,
                [0.95, 0.78, 0.08],
            ),
        ];
        self.ajouter(Lot::repris(objets, 0, x, z));
        if let Some(maisons) = maisons {
            maisons.push(Maison {
                site: Site {
                    x,
                    z,
                    sol: y,
                    a: f.a + if cote < 0. { PI } else { 0. },
                    graine: self.c.graine.unwrap_or(0),
                },
                l: 2.2,
                w: 2.,
                h: 2.2,
                theme: "",
                bas: None,
                enduit: None,
                cabane: true,
                baikal: None,
            });
        }
    }

    /// Damier, cases de la grille et portique des feux.
    pub fn depart(&mut self) -> Portique {
        let (c, m, w) = (self.c, self.m, self.w);
        let f0 = cadre(c, 0);
        let rot = cap_rot(f0.a);
        let mut lot = Lot::default();
        for k in 0..12 {
            for rang in 0..2 {
                let d = -w + 0.3 + (f64::from(k) + 0.5) * (2. * w - 0.6) / 12.;
                let s = (f64::from(rang) - 0.5) * 1.1;
                let p = [
                    f0.x + f0.r[0] * d + f0.t[0] * s,
                    hauteur_route(m, &f0, d, w) + 0.012,
                    f0.z + f0.r[2] * d + f0.t[2] * s,
                ];
                let couleur = if (k + rang) % 2 == 1 {
                    [0.07, 0.07, 0.075]
                } else {
                    [0.9, 0.9, 0.88]
                };
                let s = [1.1, 0.024, (2. * w - 0.6) / 12.];
                lot.poser(boite(p, s, rot, ASPHALTE, couleur), false);
            }
        }
        for k in 0..12 {
            let i = c.abscisse_grille(k) / c.pas;
            let f = if c.partition == "ovale-des-forges" {
                cadre_ouvrage(c, i)
            } else {
                cadre(c, arrondi(i) as i64)
            };
            let d = if k % 2 == 1 { 2.4 } else { -2.4 };
            let y = hauteur_route(m, &f, d, w) + 0.012;
            for (avance, s) in [(2.4, [0.22, 0.024, 2.2]), (1.6, [1.6, 0.024, 0.16])] {
                let p = [
                    f.x + f.r[0] * d + f.t[0] * avance,
                    y,
                    f.z + f.r[2] * d + f.t[2] * avance,
                ];
                let trait_blanc = boite(p, s, cap_rot(f.a), ASPHALTE, [0.88, 0.88, 0.85]);
                lot.poser(trait_blanc, false);
            }
        }
        let y = hauteur_route(m, &f0, 0., w);
        for cote in [-1., 1.] {
            let p = point_plan(&f0, cote * (w + 1.6), y);
            let montant = boite(
                [p[0], p[1] + 3.6, p[2]],
                [0.5, 7.2, 0.5],
                rot,
                0.375,
                [0.22, 0.24, 0.26],
            );
            lot.poser(montant.heurtable("pilier"), true);
        }
        let devant = |d: f64, h: f64, recul: f64| {
            [
                f0.x + f0.r[0] * d - f0.t[0] * recul,
                y + h,
                f0.z + f0.r[2] * d - f0.t[2] * recul,
            ]
        };
        let poutre = boite(
            [f0.x, y + 7.4, f0.z],
            [0.7, 0.9, 2. * w + 3.8],
            rot,
            0.375,
            [0.18, 0.2, 0.22],
        );
        lot.poser(poutre.heurtable("poutre"), true);
        lot.poser(
            boite(
                [f0.x - f0.t[0] * 0.36, y + 7.4, f0.z - f0.t[2] * 0.36],
                [0.04, 0.5, 2. * w + 3.6],
                rot,
                16.,
                [0.92, 0.92, 0.9],
            ),
            false,
        );
        let mut portique = Portique {
            cap: f0.a,
            feux: Vec::new(),
        };
        for k in 0..5 {
            let p = devant((f64::from(k) - 2.) * 1.25, 6.95, 0.42);
            let fond = [p[0] + f0.t[0] * 0.05, p[1], p[2] + f0.t[2] * 0.05];
            lot.poser(
                boite(fond, [0.12, 0.78, 0.78], rot, 7., [0.03, 0.03, 0.035]),
                false,
            );
            (portique.feux).push([p[0] - f0.t[0] * 0.03, p[1], p[2] - f0.t[2] * 0.03]);
        }
        self.deposer(lot, Some(0));
        portique
    }
}
/// Passages couverts du circuit, pour les fonctions de [`crate::couverts`].
pub(super) fn couverts_du(c: &Parcours) -> Vec<couverts::Couvert> {
    let ouvrages = if c.couverts.is_empty() {
        c.tunnel.as_slice()
    } else {
        &c.couverts
    };
    (ouvrages.iter())
        .map(|o| couverts::Couvert {
            genre: match o.genre {
                "tunnel" | "" => Some(couverts::Genre::Tunnel),
                "galerie" => Some(couverts::Genre::Galerie),
                _ => None,
            },
            ouvert: match o.cote {
                "G" => Some(couverts::Cote::Gauche),
                "D" => Some(couverts::Cote::Droite),
                _ => None,
            },
            debut: o.debut,
            fin: o.fin,
            mur: o.mur,
            hauteur: o.hauteur,
            id: None,
        })
        .collect()
}
