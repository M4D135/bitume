//! Saison du décor : pigments du sol, fanions d'été, bonhommes de neige et sapins de fête.
use super::super::calcul::{PI, Vecteur, dans_couvert, lisse};
use super::super::{Nappe, Objet, angles, cadre};
use super::amenagement::Enceinte;
use super::image::LotImage;
use super::lots::{Chantier, cylindre};
use super::mobilier::couverts_du;
use super::obstacles::{Contour, Obstacle};
use super::outils::{Alea, point_plan};
use super::terrain::Terrain;
use super::themes::{Famille, PLANCHES, Periode, Profil, Theme};
use super::{super::nappe::PAS, Qualite};
use crate::circuit::{arrondi, max, min};
use crate::couverts;
use crate::export::vegetation::Ecologie;

const FANIONS: [Vecteur; 6] = [
    [0.85, 0.16, 0.12],
    [0.95, 0.78, 0.16],
    [0.16, 0.42, 0.78],
    [0.18, 0.62, 0.30],
    [0.92, 0.92, 0.88],
    [0.90, 0.45, 0.12],
];
const AMPOULES: [Vecteur; 5] = [
    [1., 0.72, 0.30],
    [1., 0.35, 0.22],
    [0.45, 0.75, 1.],
    [1., 0.90, 0.45],
    [0.55, 1., 0.55],
];
const NEIGE: Vecteur = [0.95, 0.97, 1.];
const BOIS: Vecteur = [0.26, 0.17, 0.09];
const NOIR: Vecteur = [0.08, 0.08, 0.09];

/// Teinte l'herbe, et la neige des plateaux et des montagnes, dans les couleurs de la saison. Rivages, parois et
/// marquages gardent leur teinte.
pub(super) fn teindre<'n>(
    nappes: impl Iterator<Item = &'n mut Nappe>,
    terrain: &Terrain,
    th: &Theme,
    saison: &Profil,
    ecologie: &Ecologie,
) {
    for n in nappes {
        let terre = n.genre == "terrain";
        if !terre && n.genre != "accotement" {
            continue;
        }
        let coefficients = n.coefficients_saison.take();
        let mut herbe = vec![false; n.sommets.len() / PAS];
        if terre {
            for &t in &n.herbe {
                for &i in &n.indices[t as usize..t as usize + 3] {
                    herbe[i as usize] = true;
                }
            }
        }
        for (v, sommet) in n.sommets.chunks_exact_mut(PAS).enumerate() {
            let lu = |k: usize| f64::from(sommet[k]);
            let plat = lu(4);
            let plateau = saison.neige && th.aride && terre && plat > 0.65;
            let rocher = plateau || saison.neige && th.montagnes && terre && plat > 0.45;
            let part_saison = if let Some(c) = &coefficients {
                if herbe[v] || rocher {
                    f64::from(c[v]) / 255.
                } else {
                    0.
                }
            } else if !terre {
                f64::from(u8::from(lu(9) == 8.))
            } else if herbe[v] || plateau {
                let rive = th.eau.map_or(1., |eau| lisse(eau + 0.7, eau + 4., lu(1)));
                lisse(0.47, 0.82, plat) * rive
            } else {
                0.
            };
            if part_saison == 0. || part_saison.is_nan() {
                continue;
            }
            let (x, z) = (lu(0), lu(2));
            let habitat = ecologie.richesse(x, z);
            let couleur = [lu(10), lu(11), lu(12)];
            let teindre = |s: &Profil| s.teinte(Famille::Sol, couleur, x, z, Some(&habitat));
            let mut teinte = match terrain.second_paysage(x, z) {
                Some((1., second)) => teindre(second),
                _ => teindre(saison),
            };
            if let Some((part, second)) = terrain.second_paysage(x, z)
                && part > 0.
                && part < 1.
            {
                let autre = teindre(second);
                for a in 0..3 {
                    teinte[a] += (autre[a] - teinte[a]) * part;
                }
            }
            for a in 0..3 {
                sommet[10 + a] = (couleur[a] + (teinte[a] - couleur[a]) * part_saison) as f32;
            }
        }
    }
}

/// Fête en cours de pose.
struct Fete<'c, 'e, 'a> {
    ch: &'c Chantier<'e, 'a>,
    r: Alea,
    niveau: usize,
    obstacles: &'c [Obstacle],
    objets: Vec<Objet>,
    /// Rangs repris au loin, et objets propres au lointain.
    loin: Vec<Result<usize, Objet>>,
}
/// Lieu libre au bord de la piste, et direction de la piste.
struct Place {
    p: Vecteur,
    vers: [f64; 2],
}
impl Fete<'_, '_, '_> {
    /// Altitude d'un sol presque plat et sec.
    fn sol_plan(&self, x: f64, z: f64) -> Option<f64> {
        let t = self.ch.terrain;
        let y = t.sol(x, z);
        let eau = (t.niveau_eau_local(x, z))
            .filter(|e| e.is_finite())
            .or(t.niveau_eau);
        if !y.is_finite() || eau.is_some_and(|eau| eau.is_finite() && y < eau + 1.) {
            return None;
        }
        let plan = [[1.6, 0.], [-1.6, 0.], [0., 1.6], [0., -1.6]]
            .iter()
            .all(|[dx, dz]| {
                let h = t.sol(x + dx, z + dz);
                h.is_finite() && !((h - y).abs() > 1.1)
            });
        plan.then_some(y)
    }
    fn sous_toit(&self, s: f64) -> bool {
        let c = self.ch.c;
        dans_couvert(c, s, 20.) || couverts::dans_tunnel(c.longueur, &couverts_du(c), s, 20.)
    }
    fn occupe(&self, x: f64, z: f64, rayon: f64, [y0, y1]: [f64; 2]) -> bool {
        let m = self.ch.m;
        self.obstacles.iter().any(|o| match o.contour {
            Contour::Prisme { p, s, .. } => {
                (x - p[0]).abs() < s[0] / 2. + rayon && (z - p[2]).abs() < s[2] / 2. + rayon
            }
            Contour::Cercle { bas, haut, .. } | Contour::Boite { bas, haut, .. }
                if haut < y0 || bas > y1 =>
            {
                false
            }
            Contour::Cercle {
                x: ox, z: oz, r, ..
            } => {
                let (dx, dz) = (x - ox, z - oz);
                dx * dx + dz * dz < m.puissance(r + rayon, 2.)
            }
            Contour::Boite {
                x: ox,
                z: oz,
                angle,
                hx,
                hz,
                ..
            } => {
                let (dx, dz) = (x - ox, z - oz);
                let (ca, sa) = (m.cos(angle), m.sin(angle));
                (dx * ca + dz * sa).abs() < hx + rayon && (-dx * sa + dz * ca).abs() < hz + rayon
            }
        })
    }
    fn poser(&mut self, o: Objet, distant: bool) {
        if distant {
            self.loin.push(Ok(self.objets.len()));
        }
        self.objets.push(o);
    }
    /// Cylindre couché de `a` à `b`.
    fn tige(&self, a: Vecteur, b: Vecteur, d: f64, jeu: f64, mat: f64, couleur: Vecteur) -> Objet {
        let m = self.ch.m;
        let [dx, dy, dz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
        let l = m.hypot3(dx, dy, dz);
        Objet::neuf(
            "cylinder",
            std::array::from_fn(|k| (a[k] + b[k]) / 2.),
            [d, l + jeu, d],
            [m.acos(max(-1., min(1., dy / l))), m.atan2(dx, dz), 0.],
            mat,
            couleur,
        )
    }

    /// Guirlandes de fanions le long de la ligne droite bordée de tribunes.
    fn ete(&mut self, enceinte: Enceinte) {
        if !(enceinte.fin - enceinte.debut > 40.) {
            return;
        }
        let nombre = [3, 4, 5][self.niveau];
        let portee = enceinte.fin - enceinte.debut - 28.;
        for k in 0..nombre {
            let hasard = (self.r.tirer() - 0.5) * 0.6;
            let s =
                enceinte.debut + 14. + (f64::from(k) + 0.5 + hasard) * portee / f64::from(nombre);
            let prefere = if self.r.tirer() < 0.5 { -1. } else { 1. };
            let place = (0..14).find_map(|essai| self.bande_libre(s, prefere, essai));
            if let Some(poteaux) = place {
                self.guirlande(poteaux);
            }
        }
    }
    /// Pieds des deux mâts, au sol.
    fn bande_libre(&mut self, s: f64, prefere: f64, essai: u32) -> Option<[Vecteur; 2]> {
        let (c, w) = (self.ch.c, self.ch.w);
        let cote = if essai % 2 == 1 { -prefere } else { prefere };
        let d = w + 10. + f64::from(essai / 2) * 6. + self.r.tirer() * 3.;
        let long = 11. + self.r.tirer() * 5.;
        let [p0, p1] = [s - long / 2., s + long / 2.].map(|s| {
            let f = cadre(c, arrondi(s / c.pas) as i64);
            point_plan(&f, cote * d, 0.)
        });
        let degage = [p0, p1].iter().all(|p| {
            let q = self.ch.index.interroger(p[0], p[2], 120.);
            q.i.is_some() && !(q.d < w + 9.)
        });
        if !degage || c.emprise_stands(s, cote * d, 4.) || self.sous_toit(s) {
            return None;
        }
        let y0 = self.sol_plan(p0[0], p0[2])?;
        let y1 = self.sol_plan(p1[0], p1[2])?;
        if self.occupe(p0[0], p0[2], 0.8, [y0, y0 + 5.])
            || self.occupe(p1[0], p1[2], 0.8, [y1, y1 + 5.])
        {
            return None;
        }
        let hauteurs = [min(y0, y1) + 2.8, max(y0, y1) + 5.];
        let gene = (1..=4).any(|j| {
            let t = f64::from(j) / 5.;
            let x = p0[0] + (p1[0] - p0[0]) * t;
            let z = p0[2] + (p1[2] - p0[2]) * t;
            self.occupe(x, z, 1.4, hauteurs)
        });
        (!gene).then_some([[p0[0], y0, p0[2]], [p1[0], y1, p1[2]]])
    }
    /// Deux mâts, un câble en chaînette de huit brins et sept fanions.
    fn guirlande(&mut self, [p0, p1]: [Vecteur; 2]) {
        let m = self.ch.m;
        let (haut0, haut1) = (p0[1] + 4.5, p1[1] + 4.5);
        let fleche = 0.5 + self.r.tirer() * 0.3;
        let point = |t: u32| {
            let u = f64::from(t) / 8.;
            [
                p0[0] + (p1[0] - p0[0]) * u,
                haut0 + (haut1 - haut0) * u - fleche * 4. * u * (1. - u),
                p0[2] + (p1[2] - p0[2]) * u,
            ]
        };
        for [x, y, z] in [p0, p1] {
            let mat = cylindre([x, y + 2.25, z], [0.1, 4.5, 0.1], 0.375, [0.55, 0.56, 0.57]);
            self.poser(mat, false);
        }
        for j in 0..8 {
            let brin = self.tige(point(j), point(j + 1), 0.022, 0.01, 0., [0.32, 0.33, 0.35]);
            self.poser(brin, false);
        }
        for j in 1..8 {
            let (a, b, p) = (point(j - 1), point(j + 1), point(j));
            let ax = m.unite([b[0] - a[0], 0., b[2] - a[2]]);
            let couleur = FANIONS[(self.r.tirer() * 6.).floor() as usize % FANIONS.len()];
            let fanion = Objet::neuf(
                "wedge",
                [p[0], p[1] - 0.16, p[2]],
                [0.34, 0.32, 0.02],
                angles(m, [ax, [0., -1., 0.], [ax[2], 0., -ax[0]]]),
                16.,
                couleur,
            );
            self.poser(fanion, false);
        }
    }

    /// Place libre à plus de `recul` de l'axe.
    fn place(&mut self, recul: f64, etendue: f64, rayon: f64) -> Option<Place> {
        let c = self.ch.c;
        for _ in 0..48 {
            let s = self.r.tirer() * c.longueur;
            let cote = if self.r.tirer() < 0.5 { -1. } else { 1. };
            let d = cote * (recul + self.r.tirer() * etendue);
            let f = cadre(c, arrondi(s / c.pas) as i64);
            let [x, _, z] = point_plan(&f, d, 0.);
            let q = self.ch.index.interroger(x, z, 120.);
            let Some(i) = q.i.filter(|_| !(q.d < recul + 0.5)) else {
                continue;
            };
            if c.emprise_stands(s, d, 5.) || self.sous_toit(s) {
                continue;
            }
            let Some(y) = self.sol_plan(x, z) else {
                continue;
            };
            if self.occupe(x, z, rayon, [y, y + 2.6]) {
                continue;
            }
            return Some(Place {
                p: [x, y, z],
                vers: [c.x[i] - x, c.z[i] - z],
            });
        }
        None
    }
    fn hiver(&mut self) {
        for _ in 0..[3, 5, 7][self.niveau] {
            if let Some(place) = self.place(7., 34., 1.1) {
                self.bonhomme(&place);
            }
        }
        for k in 0..[3, 4, 6][self.niveau] {
            if let Some(place) = self.place(9., 40., 1.4) {
                self.sapin(k, place.p);
            }
        }
    }
    /// Bonhomme de neige tourné vers la piste.
    fn bonhomme(&mut self, place: &Place) {
        let m = self.ch.m;
        let [x, y, z] = place.p;
        let l = m.hypot(place.vers[0], place.vers[1]);
        let l = if l == 0. || l.is_nan() { 1. } else { l };
        let (fx, fz) = (place.vers[0] / l, place.vers[1] / l);
        let sphere = |p: Vecteur, s: Vecteur, mat: f64, couleur: Vecteur| {
            Objet::neuf("sphere", p, s, [0.; 3], mat, couleur)
        };
        for (h, s, distant) in [
            (0.40, [0.92, 0.86, 0.92], true),
            (0.98, [0.62, 0.60, 0.62], false),
            (1.42, [0.42, 0.42, 0.42], true),
        ] {
            self.poser(sphere([x, y + h, z], s, 3., NEIGE), distant);
        }
        let nez = Objet {
            r: [PI / 2., m.atan2(fx, fz), 0.],
            ..cylindre(
                [x + fx * 0.22, y + 1.44, z + fz * 0.22],
                [0.05, 0.20, 0.05],
                16.,
                [1., 0.42, 0.05],
            )
        };
        self.poser(nez, false);
        for sg in [-1., 1.] {
            let (lx, lz) = (fz * sg, -fx * sg);
            let a = [x + lx * 0.24, y + 1.02, z + lz * 0.24];
            let b = [
                x + lx * 0.66 + fx * 0.12,
                y + 1.5,
                z + lz * 0.66 + fz * 0.12,
            ];
            let bras = self.tige(a, b, 0.035, 0., PLANCHES, BOIS);
            self.poser(bras, false);
        }
        for (h, s, mat, couleur) in [
            (1.20, [0.40, 0.09, 0.40], 16., [0.70, 0.10, 0.08]),
            (1.60, [0.44, 0.035, 0.44], 7., NOIR),
            (1.70, [0.28, 0.20, 0.28], 7., NOIR),
        ] {
            self.poser(cylindre([x, y + h, z], s, mat, couleur), false);
        }
        for (h, d) in [(0.92, 0.26), (1.10, 0.24)] {
            let p = [x + fx * d, y + h, z + fz * d];
            self.poser(sphere(p, [0.07; 3], 7., [0.09, 0.09, 0.10]), false);
        }
    }
    /// Sapin aux deux guirlandes d'ampoules.
    fn sapin(&mut self, k: usize, [x, y, z]: Vecteur) {
        let m = self.ch.m;
        let h = 2.8 + self.r.tirer() * 1.8;
        let tronc = cylindre(
            [x, y + h * 0.16, z],
            [h * 0.055, h * 0.32, h * 0.055],
            PLANCHES,
            [0.30, 0.21, 0.13],
        );
        self.poser(tronc, false);
        let vert = [0.10, 0.24, 0.11].map(|v| v * (0.88 + self.r.tirer() * 0.24));
        let couronne = |hauteur: f64, diam: f64, haut: f64, lacet: f64| {
            Objet::neuf(
                "foliage",
                [x, y + h * hauteur, z],
                [h * diam, h * haut, h * diam],
                [0., lacet, 0.],
                11.,
                vert,
            )
        };
        for (diam, haut, hauteur) in [(0.50, 0.36, 0.36), (0.38, 0.32, 0.58), (0.26, 0.30, 0.78)] {
            let lacet = self.r.tirer() * 6.;
            self.poser(couronne(hauteur, diam, haut, lacet), false);
        }
        self.loin.push(Err(couronne(0.52, 0.46, 0.72, 0.)));
        for (hauteur, diam) in [(0.44, 0.44), (0.66, 0.32)] {
            let (ry, rayon) = (y + h * hauteur, h * diam * 0.49);
            let fil = Objet::neuf(
                "ring",
                [x, ry, z],
                [h * diam, 0.05, h * diam],
                [0.; 3],
                11.,
                [0.05, 0.13, 0.04],
            );
            self.poser(fil, false);
            for j in 0..6 {
                let a = j as f64 * PI / 3. + self.r.tirer() * 0.5;
                let ampoule = Objet::neuf(
                    "octa",
                    [x + m.cos(a) * rayon, ry + 0.04, z + m.sin(a) * rayon],
                    [0.09; 3],
                    [0.; 3],
                    5.,
                    AMPOULES[(j + k) % AMPOULES.len()],
                );
                self.poser(ampoule.emission(1.5), false);
            }
        }
        let etoile = Objet::neuf(
            "octa",
            [x, y + h * 0.97, z],
            [0.14, 0.20, 0.14],
            [0.; 3],
            5.,
            [1., 0.85, 0.35],
        );
        self.poser(etoile.emission(2.2), true);
    }
}
impl Chantier<'_, '_> {
    /// Lot des fêtes d'été ou d'hiver, hors des collisions et de l'herbier.
    pub fn fetes(
        &mut self,
        qualite: Qualite,
        obstacles: &[Obstacle],
        enceinte: Enceinte,
    ) -> Option<LotImage> {
        let id = self.saison.id;
        let sel = match id {
            Periode::Ete => 4271,
            Periode::Hiver if self.saison.neige => 9161,
            _ => return None,
        };
        let graine = (self.c.graine.unwrap_or(0).wrapping_mul(7919)).wrapping_add(sel);
        let mut f = Fete {
            ch: self,
            r: Alea::neuf(graine),
            niveau: qualite as usize,
            obstacles,
            objets: Vec::new(),
            loin: Vec::new(),
        };
        if id == Periode::Ete {
            f.ete(enceinte);
        } else {
            f.hiver();
        }
        let (objets, loin) = (f.objets, f.loin);
        if objets.is_empty() {
            return None;
        }
        let m = self.m;
        let mut centre = [0.; 3];
        for o in &objets {
            for (somme, p) in centre.iter_mut().zip(o.p) {
                *somme += p / objets.len() as f64;
            }
        }
        let rayon = objets.iter().fold(0., |rayon, o| {
            let d = m.hypot3(o.p[0] - centre[0], o.p[1] - centre[1], o.p[2] - centre[2]);
            max(rayon, d + m.norme(o.s) / 2. + 0.3)
        });
        let loin = (loin.into_iter())
            .map(|l| match l {
                Ok(rang) => super::super::Lointain::Meme(rang),
                Err(o) => super::super::Lointain::Propre(Box::new(o)),
            })
            .collect();
        let [objets, loin] = self.garder(objets, loin);
        Some(LotImage {
            objets,
            loin,
            centre,
            rayon,
            bascule: 520.,
            arbres: None,
            saison: Some(id),
        })
    }
}
