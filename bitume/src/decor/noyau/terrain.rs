//! Relief autour du circuit : grille raccordée à la chaussée par une pondération des hauteurs de l'axe, tuiles et eau.
use super::super::calcul::{Vecteur, lisse};
use super::super::lieux::destinations::Pont;
use super::super::nappe::{Atelier, PAS};
use super::super::ovale::Littoral;
use super::super::paysages::lagon::{self, Lagon};
use super::super::paysages::secteurs::Secteurs;
use super::super::paysages::{baikal, cimes};
use super::super::{Interroger, Nappe, Proche, marseille};
use super::axe::Index;
use super::outils::{bruit, fbm, hache, melange};
use super::route::Troncon;
use super::themes::{Profil, Theme, couleur_prairie};
use crate::circuit::{Maths, Parcours, arrondi, max, min};
use crate::export::vegetation::Ecologie;
use std::collections::HashMap;
use std::f64::consts::PI;

const TUILE: usize = 14;

/// Étendue du relief lointain.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, Hash)]
pub enum Horizon {
    #[default]
    Complet,
    Etendu,
    Couloir,
}
/// Sommets du terrain, colonne par colonne.
#[derive(Clone, Debug, PartialEq)]
pub struct Grille {
    pub x0: f64,
    pub z0: f64,
    pub nx: usize,
    pub nz: usize,
    pub pas: f64,
    /// Diagonales alternées d'une case à l'autre.
    pub alterne: bool,
    pub hauteurs: Vec<f32>,
}
/// Découpage des cases, pour poser une arête exactement sur les faces du sol.
#[derive(Clone, Copy, Debug)]
pub(super) struct Mailles {
    pub x0: f64,
    pub z0: f64,
    pub pas: f64,
    pub alterne: bool,
    pub inversees: bool,
}
enum Relief<'a> {
    Grille {
        grille: Grille,
        littoral: Option<Littoral<'a>>,
        pont: Option<Pont>,
    },
    Marseille(marseille::Terrain<'a>),
}
/// Second paysage d'un circuit mixte : son poids par sommet et sa saison.
struct Second {
    poids: Vec<u8>,
    saison: Profil,
}
/// Sol du décor.
pub struct Terrain<'a> {
    relief: Relief<'a>,
    /// Reliefs et eaux, repris par le décor à la fin de l'assemblage.
    pub nappes: Vec<Nappe>,
    pub niveau_eau: Option<f64>,
    pub lagon: Option<Lagon>,
    pub baikal: Option<baikal::Plan>,
    /// x et z les plus petits, puis les plus grands.
    pub bornes: [f64; 4],
    second: Option<Second>,
}

pub(super) struct Entree<'e, 'a> {
    pub c: &'a Parcours,
    pub theme: &'e Theme,
    pub index: &'e Index,
    pub graine: f64,
    pub ecologie: Option<&'e Ecologie>,
    pub organique: bool,
    pub saison: &'e Profil,
    pub pont: Option<&'e Pont>,
    pub cimes: Option<&'e cimes::Plan<'e>>,
    pub secteurs: Option<&'e Secteurs>,
    pub marseille: Option<&'a marseille::Marseille>,
    /// Le décor se charge par portions : ses tuiles éloignées ne sont que de l'horizon.
    pub corridor: bool,
    pub decor_cinema: bool,
    pub neige_volume: bool,
    pub horizon: Option<Horizon>,
}

impl Grille {
    fn lire(&self, i: usize, j: usize) -> f64 {
        self.hauteurs
            .get(j * self.nx + i)
            .map_or(f64::NAN, |&h| f64::from(h))
    }
    /// Case d'un point, bornée à la grille, et sa position dans la case.
    fn case(&self, x: f64, z: f64) -> (usize, usize, f64, f64) {
        let (fi, fj) = ((x - self.x0) / self.pas, (z - self.z0) / self.pas);
        let i = max(0., min(self.nx as f64 - 2., fi.floor()));
        let j = max(0., min(self.nz as f64 - 2., fj.floor()));
        let (u, v) = (max(0., min(1., fi - i)), max(0., min(1., fj - j)));
        (i as usize, j as usize, u, v)
    }
    /// Altitude entre les quatre sommets d'une case, −100 000 au dehors.
    fn hauteur(&self, x: f64, z: f64) -> f64 {
        let (gi, gj) = ((x - self.x0) / self.pas, (z - self.z0) / self.pas);
        let (i0, j0) = (gi.floor(), gj.floor());
        if i0 < 0. || j0 < 0. || i0 + 1. >= self.nx as f64 || j0 + 1. >= self.nz as f64 {
            return -1e5;
        }
        let (u, v) = (gi - i0, gj - j0);
        let (i, j) = (i0 as usize, j0 as usize);
        (1. - v) * ((1. - u) * self.lire(i, j) + u * self.lire(i + 1, j))
            + v * ((1. - u) * self.lire(i, j + 1) + u * self.lire(i + 1, j + 1))
    }
}

impl<'a> Terrain<'a> {
    pub fn sol(&self, x: f64, z: f64) -> f64 {
        self.altitude(x, z, false)
    }
    /// Altitude du sol dessiné, triangle par triangle.
    pub fn sol_rendu(&self, x: f64, z: f64) -> f64 {
        self.altitude(x, z, true)
    }
    fn altitude(&self, x: f64, z: f64, rendu: bool) -> f64 {
        let (g, littoral, pont) = match &self.relief {
            Relief::Marseille(t) if rendu => return t.sol_rendu(x, z),
            Relief::Marseille(t) => return t.sol(x, z),
            Relief::Grille {
                grille,
                littoral,
                pont,
            } => (grille, littoral, pont),
        };
        let (i, j, u, v) = g.case(x, z);
        let (h00, h10) = (g.lire(i, j), g.lire(i + 1, j));
        let (h01, h11) = (g.lire(i, j + 1), g.lire(i + 1, j + 1));
        let gorge = pont.is_some_and(|p| {
            let (dx, dz) = (x - p.f.x, z - p.f.z);
            (dx * p.tx + dz * p.tz).abs() <= p.demi + g.pas
                && (dz * p.tx - dx * p.tz).abs() <= 145. + g.pas
        });
        let lagon = (self.lagon.as_ref()).is_some_and(|l| l.contient_cellule(i as i64, j as i64));
        if rendu || littoral.is_some() || gorge || lagon {
            return if g.alterne && (i + j) & 1 != 0 {
                if u + v <= 1. {
                    h00 + (h10 - h00) * u + (h01 - h00) * v
                } else {
                    h11 + (h01 - h11) * (1. - u) + (h10 - h11) * (1. - v)
                }
            } else if u >= v {
                h00 + (h10 - h00) * u + (h11 - h10) * v
            } else {
                h00 + (h11 - h01) * u + (h01 - h00) * v
            };
        }
        h00 * (1. - u) * (1. - v) + h10 * u * (1. - v) + h01 * (1. - u) * v + h11 * u * v
    }
    /// Niveau de l'eau à cet endroit, NaN à sec ; `None` si le circuit n'a qu'un niveau général.
    pub fn niveau_eau_local(&self, x: f64, z: f64) -> Option<f64> {
        match (&self.relief, &self.lagon) {
            (
                Relief::Grille {
                    littoral: Some(l), ..
                },
                _,
            ) => Some(l.niveau_eau_a(x, z)),
            (_, Some(l)) => Some(l.niveau_eau_a(x, z)),
            _ => None,
        }
    }
    /// Grille des hauteurs ; Marseille n'en a pas.
    pub fn grille(&self) -> Option<&Grille> {
        match &self.relief {
            Relief::Grille { grille, .. } => Some(grille),
            Relief::Marseille(_) => None,
        }
    }
    pub(super) fn mailles(&self) -> Mailles {
        match &self.relief {
            Relief::Grille { grille: g, .. } => Mailles {
                x0: g.x0,
                z0: g.z0,
                pas: g.pas,
                alterne: g.alterne,
                inversees: false,
            },
            Relief::Marseille(_) => {
                let g = marseille::Terrain::GRILLE;
                Mailles {
                    x0: g.x0,
                    z0: g.z0,
                    pas: g.pas,
                    alterne: g.alterne,
                    inversees: g.diagonales_inversees,
                }
            }
        }
    }
    /// Part du second paysage à cet endroit et sa saison.
    pub(super) fn second_paysage(&self, x: f64, z: f64) -> Option<(f64, &Profil)> {
        let (Some(s), Relief::Grille { grille: g, .. }) = (&self.second, &self.relief) else {
            return None;
        };
        let (i, j, u, v) = g.case(x, z);
        let k = j * g.nx + i;
        let p = |k: usize| s.poids.get(k).map_or(f64::NAN, |&p| f64::from(p));
        let part = ((p(k) * (1. - u) + p(k + 1) * u) * (1. - v)
            + (p(k + g.nx) * (1. - u) + p(k + g.nx + 1) * u) * v)
            / 255.;
        Some((part, &s.saison))
    }
}
impl super::super::Terrain for Terrain<'_> {
    fn sol(&self, x: f64, z: f64) -> f64 {
        self.altitude(x, z, false)
    }
    fn niveau_eau(&self) -> Option<f64> {
        self.niveau_eau
    }
    fn nappes(&self) -> Option<&[Nappe]> {
        Some(&self.nappes)
    }
    fn lagon(&self) -> Option<&lagon::Reperes> {
        self.lagon.as_ref().map(|l| &l.reperes)
    }
    fn niveau_eau_a(&self, x: f64, z: f64) -> f64 {
        self.niveau_eau_local(x, z).unwrap_or(f64::NAN)
    }
}

/// Points de l'axe tous les 18 m, pour les hauteurs au-delà du rayon de l'index.
struct Fond {
    points: Vec<[f32; 3]>,
    pas: usize,
    y: f64,
}
/// Répartition de deux paysages, sommet par sommet.
struct Partage {
    palette: Theme,
    axe: Vec<u8>,
    centres: [[f64; 2]; 2],
    sol: Vec<u8>,
    pigments: Vec<u8>,
}
/// Sommet isolé du karst : position, demi-axes et hauteur.
type Pic = [f64; 5];

struct Champ<'e, 'a> {
    e: &'e Entree<'e, 'a>,
    m: Maths,
    /// Étendue de la grille : x0, x1, z0, z1.
    b: [f64; 4],
    centre: [f64; 2],
    pics: Vec<Pic>,
    littoral: Option<Littoral<'a>>,
    baikal: Option<baikal::Plan>,
    mer: [f64; 2],
    mer_debut: f64,
    fond: Option<Fond>,
    eau: f64,
}

fn octet(x: f64) -> u8 {
    x as i64 as u8
}

impl Champ<'_, '_> {
    fn hauteur(&self, x: f64, z: f64, cellule: usize, partage: Option<&mut Partage>) -> (f64, f64) {
        let (e, m, th, g) = (self.e, self.m, self.e.theme, self.e.graine);
        let rayon_q = if th.karstique { 380. } else { 230. };
        let q = e.index.sonder(x, z, rayon_q);
        let mut indice = q.i;
        let (mut d, mut yt) = match q.i {
            Some(_) => (q.d, q.y),
            None => (1e4, 0.),
        };
        if let Some(f) = &self.fond
            && (q.i.is_none() || d > rayon_q - 65.)
        {
            let (mut d2min, mut sy, mut sw) = (f64::INFINITY, 0., 0.);
            for (k, p) in f.points.iter().enumerate() {
                let (dx, dz) = (f64::from(p[0]) - x, f64::from(p[2]) - z);
                let d2 = dx * dx + dz * dz;
                if d2 < d2min {
                    d2min = d2;
                    if partage.is_some() && q.i.is_none() {
                        indice = Some(k * f.pas);
                    }
                }
                let w = 1. / (d2 + 2500.);
                sy += w * f64::from(p[1]);
                sw += w;
            }
            let d_loin = d2min.sqrt();
            let y_loin = if sw > 0. { sy / sw } else { f.y };
            if q.i.is_none() {
                (d, yt) = (d_loin, y_loin);
            } else {
                let t = lisse(rayon_q - 65., rayon_q - 5., d);
                d += (d_loin - d) * t;
                yt += (y_loin - yt) * t;
            }
            // Loin du tracé, l'altitude de référence redescend vers le fond de vallée.
            yt += (f.y - yt) * lisse(260., 1050., d) * 0.65;
        }
        let mut h = yt - 0.9 * (1. - lisse(26., 34., d));
        let nat = (fbm(x / th.echelle, z / th.echelle, g, 5) - 0.45) * th.relief * 2.;
        let palier = if th.karstique {
            let niveau = nat / 7.;
            7. * (niveau.floor() + lisse(0.72, 1., niveau - niveau.floor()))
        } else {
            nat
        };
        h += palier * lisse(30., 260., d);
        let sec = |h: f64, marge: f64| th.eau.is_none() || h > self.eau + marge;
        if e.neige_volume && e.organique && e.saison.neige && d > 14. && sec(h, 1.5) {
            h += (0.46 + 0.22 * fbm(x / 19., z / 19., g + 977., 2)) * lisse(14., 28., d);
        }
        if e.decor_cinema && d > 150. && sec(h, 2.5) {
            h += (14. + 18. * fbm(x / 160., z / 160., g + 97., 2)) * lisse(150., 380., d);
        }
        let (rx, rz) = (x - self.centre[0], z - self.centre[1]);
        if !self.pics.is_empty() {
            h += self.karst(x, z, d);
        }
        if th.montagnes {
            h += self.cretes(x, z, d);
        }
        if th.volcanique {
            h += self.caldeiras(x, z) * lisse(150., 420., d);
        }
        if th.aride {
            let lit = (rz - 170. - rx * 0.24 - 85. * m.sin(rx / 420.)).abs();
            let ravine = 42. * (1. - lisse(28., 130., lit));
            h += self.plateaux(x, z) * lisse(135., 350., d) - ravine * lisse(65., 180., d);
        }
        if let Some(b) = &self.baikal {
            h = b.relief(x, z, d, h);
        } else if let Some(l) = &self.littoral {
            h = l.relief(x, z, h);
        } else if th.eau.is_some() {
            let p = rx * self.mer[0] + rz * self.mer[1];
            if th.pacifique {
                h = self.cote_haute(-rx * self.mer[1] + rz * self.mer[0], p, d, h);
            } else {
                h -= 34.
                    * lisse(self.mer_debut - 40., self.mer_debut + 220., p)
                    * lisse(60., 140., d);
            }
        }
        if let Some(p) = e.cimes {
            h = p.relief(x, z, q.into(), h);
        }
        if let Some(partage) = partage {
            partage.peser(m, x, z, d, indice, cellule);
        }
        if let Some(p) = e.pont {
            h = p.relief(e.c, x, z, q.into(), h);
        }
        (h, d)
    }
    /// Sept sommets inégaux, en deux massifs et un éperon isolé, et la vallée qui les sépare.
    fn karst(&self, x: f64, z: f64, d: f64) -> f64 {
        let m = self.m;
        let mut sommets = 0.;
        for &[px, pz, rx, rz, haut] in &self.pics {
            let (dx, dz) = (x - px, z - pz);
            let u = (dx + 18. * m.sin(dz / 95.)) / rx;
            let v = (dz + 25. * m.sin(dx / 140.)) / rz;
            sommets += haut * m.exp(-1.7 * m.puissance(u * u + v * v, 1.25));
        }
        let ecart = x - self.centre[0];
        let fond = (z - self.centre[1] + 130. - ecart * 0.31 - 95. * m.sin(ecart / 360.)).abs();
        sommets * lisse(120., 360., d) - 18. * (1. - lisse(30., 125., fond)) * lisse(70., 220., d)
    }
    fn cretes(&self, x: f64, z: f64, d: f64) -> f64 {
        let (m, g) = (self.m, self.e.graine);
        let crete = 1. - (fbm(x / 900., z / 900., g + 9., 4) * 2. - 1.).abs();
        if !self.e.organique {
            return (120. + 260. * crete) * lisse(380., 1050., d);
        }
        let arete = |v: f64| 1. - (v * 2. - 1.).abs();
        let r1 = m.puissance(arete(bruit(x / 210., z / 210., g + 43.)), 1.65);
        let r2 = m.puissance(arete(bruit(x / 88. + 3.1, z / 88. - 2.4, g + 89.)), 1.85);
        let r3 = arete(bruit(x / 38. - 1.7, z / 38. + 4.2, g + 151.));
        let eperons = (r1 * 88. + r2 * 42. + r3 * 14.) * lisse(110., 380., d);
        (95. + 255. * crete * crete) * lisse(310., 960., d) + eperons
    }
    fn caldeiras(&self, x: f64, z: f64) -> f64 {
        let (m, [x0, x1, z0, z1]) = (self.m, self.b);
        let u = m.hypot((x - x0 - 330.) / 440., (z - z1 + 300.) / 360.);
        let v = m.hypot((x - x1 + 400.) / 570., (z - z0 - 350.) / 420.);
        270. * (m.exp(-u * u * 0.8) - 0.64 * m.exp(-u * u * 7.))
            + 190. * (m.exp(-v * v * 0.75) - 0.56 * m.exp(-v * v * 6.))
    }
    /// Trois tables de grès décentrées.
    fn plateaux(&self, x: f64, z: f64) -> f64 {
        let (m, [x0, x1, z0, z1]) = (self.m, self.b);
        let table = |cx: f64, cz: f64, rx: f64, rz: f64, angle: f64, haut: f64| {
            let (dx, dz) = (x - cx, z - cz);
            let (ca, sa) = (m.cos(angle), m.sin(angle));
            let rayon = m.hypot((dx * ca + dz * sa) / rx, (-dx * sa + dz * ca) / rz);
            haut * (1. - lisse(0.58, 1.08, rayon))
        };
        table(x0 + 440., z1 - 490., 560., 370., 0.38, 210.)
            + table(x1 - 430., z0 + 520., 450., 610., -0.63, 165.)
            + table(x1 - 800., z1 - 360., 310., 420., 0.92, 112.)
    }
    /// Trois caps inégaux et des anses ouvertes : `t` suit la côte, `p` va vers le large.
    fn cote_haute(&self, t: f64, p: f64, d: f64, h: f64) -> f64 {
        let m = self.m;
        let cloche = |v: f64| m.exp(-m.puissance(v, 2.));
        let cap = 190. * cloche((t + 540.) / 210.)
            + 110. * cloche((t - 310.) / 135.)
            + 245. * cloche((t - 850.) / 290.);
        let debut = self.mer_debut;
        let rivage = debut - 85. + cap + 48. * m.sin(t / 137. + 0.8) + 24. * m.sin(t / 61.);
        let crete = 38.
            * cloche((p - debut + 270.) / 230.)
            * (0.35 + 0.65 * fbm(t / 390., 4.7, self.e.graine + 233., 3));
        let h = h + crete * lisse(120., 340., d);
        let falaise = lisse(rivage - 42., rivage + 38., p) * lisse(50., 135., d);
        h + (self.eau - 18. - h) * falaise
    }
}
impl Partage {
    fn nouveau(c: &Parcours, secteurs: &Secteurs, palette: Theme, theme: &str) -> Self {
        let l = &secteurs.plages;
        let bornes: Vec<_> = (0..l.len())
            .filter(|&i| l[(i + l.len() - 1) % l.len()].theme != l[i].theme)
            .map(|i| l[i].debut)
            .collect();
        let mut sommes = [[0.; 3]; 2];
        let axe = (0..c.n)
            .map(|i| {
                let s = i as f64 * c.pas;
                let second = secteurs.plage(i).theme == theme;
                let distance = bornes.iter().fold(f64::INFINITY, |d, b| {
                    let ds = (s - b).abs();
                    min(min(d, ds), c.longueur - ds)
                });
                let somme = &mut sommes[usize::from(second)];
                somme[0] += c.x[i];
                somme[1] += c.z[i];
                somme[2] += 1.;
                let distance = if second { distance } else { -distance };
                octet(arrondi(255. * lisse(-95., 95., distance)))
            })
            .collect();
        Self {
            palette,
            axe,
            centres: sommes.map(|[x, z, n]| [x / max(1., n), z / max(1., n)]),
            sol: Vec::new(),
            pigments: Vec::new(),
        }
    }
    fn peser(&mut self, m: Maths, x: f64, z: f64, d: f64, indice: Option<usize>, cellule: usize) {
        let [da, db] = self.centres.map(|c| m.hypot(x - c[0], z - c[1]));
        let paysage = lisse(-280., 280., da - db) * 255.;
        let axe = indice.and_then(|i| self.axe.get(i)).copied();
        let rive = axe.map_or(paysage, f64::from);
        self.pigments[cellule] = octet(arrondi(rive + (paysage - rive) * lisse(22., 195., d)));
        // Le contour de l'eau et les habitats suivent un poids distinct du pigment.
        self.sol[cellule] =
            axe.unwrap_or_else(|| octet(arrondi(255. * lisse(-180., 180., da - db))));
    }
}

/// Terre bornée sous les vrais triangles roulables, quel que soit le choix de diagonale.
fn degager(route: &[Troncon], g: &mut Grille) {
    let case = |v: f64, origine: f64| ((v - origine) / g.pas).floor() as i64;
    for nap in route.iter().map(|t| &t.nappe) {
        for (t, &surface) in nap.indices.chunks_exact(3).zip(&nap.surfaces) {
            if !matches!(surface, 1 | 2) {
                continue;
            }
            let [a, b, c] = [0, 1, 2].map(|k| {
                let s = &nap.sommets[PAS * t[k] as usize..];
                [0, 1, 2].map(|j| f64::from(s[j]))
            });
            if (b[0] - a[0]) * (c[2] - a[2]) == (b[2] - a[2]) * (c[0] - a[0]) {
                continue;
            }
            let hauteur = min(min(a[1], b[1]), c[1]) - 0.35;
            let bas = |k: usize| min(min(a[k], b[k]), c[k]);
            let haut = |k: usize| max(max(a[k], b[k]), c[k]);
            let (i0, i1) = (case(bas(0), g.x0), 1 + case(haut(0), g.x0));
            let (j0, j1) = (case(bas(2), g.z0), 1 + case(haut(2), g.z0));
            for j in j0.max(0)..=j1.min(g.nz as i64 - 1) {
                for i in i0.max(0)..=i1.min(g.nx as i64 - 1) {
                    let h = &mut g.hauteurs[j as usize * g.nx + i as usize];
                    *h = min(f64::from(*h), hauteur) as f32;
                }
            }
        }
    }
}

/// Construit le terrain. `route` : rubans sous lesquels la terre se dégage.
pub(super) fn construire<'a>(e: &Entree<'_, 'a>, route: Option<&[Troncon]>) -> Terrain<'a> {
    let c = e.c;
    if let Some(t) = e.marseille.and_then(|m| {
        let reglages = marseille::Reglages {
            matieres: e.theme.matieres,
            organique: e.organique,
            decor_cinema: e.decor_cinema,
            neige_volume: e.neige_volume,
            horizon: match e.horizon {
                Some(Horizon::Etendu) => marseille::Horizon::Etendu,
                Some(Horizon::Couloir) => marseille::Horizon::Couloir,
                Some(Horizon::Complet) => marseille::Horizon::Complet,
                None if e.decor_cinema => marseille::Horizon::Couloir,
                None => marseille::Horizon::Complet,
            },
        };
        m.terrain(c, &reglages)
    }) {
        return Terrain {
            nappes: t.nappes.iter().map(convertir).collect(),
            niveau_eau: Some(marseille::NIVEAU_MER),
            lagon: None,
            baikal: None,
            bornes: t.bornes,
            second: None,
            relief: Relief::Marseille(t),
        };
    }
    Chantier::nouveau(e, route).terminer()
}
fn convertir(n: &marseille::Nappe) -> Nappe {
    Nappe {
        sommets: n.sommets.clone(),
        indices: n.indices.clone(),
        centre: n.centre,
        rayon: n.rayon,
        genre: match n.surface {
            marseille::Surface::Terrain => "terrain",
            marseille::Surface::Eau => "eau",
            marseille::Surface::Panorama => "panorama",
        },
        herbe: n.herbe.clone(),
        ..Nappe::default()
    }
}

/// Grille calculée, prête à découper en tuiles.
struct Chantier<'e, 'a> {
    e: &'e Entree<'e, 'a>,
    champ: Champ<'e, 'a>,
    grille: Grille,
    /// Distance de chaque sommet à l'axe.
    distances: Vec<f32>,
    partage: Option<Partage>,
    lagon: Option<Lagon>,
    etendu: bool,
    /// Direction du soleil quand le relief porte son ombre.
    ombre: Option<Vecteur>,
}
impl<'e, 'a> Chantier<'e, 'a> {
    fn nouveau(e: &'e Entree<'e, 'a>, route: Option<&[Troncon]>) -> Self {
        let (c, th, m) = (e.c, e.theme, e.c.maths);
        let etendu = e.horizon == Some(Horizon::Etendu);
        let bornes = |v: &[f64]| {
            v.iter()
                .fold((f64::INFINITY, f64::NEG_INFINITY), |(a, b), &v| {
                    (min(a, v), max(b, v))
                })
        };
        let ((x0, x1), (z0, z1)) = (bornes(&c.x), bornes(&c.z));
        let marge = if e.decor_cinema {
            min(th.marge, if etendu { 1020. } else { 740. })
        } else {
            th.marge
        };
        let pas = if e.organique { 18. } else { 24. };
        let b @ [x0, x1, z0, z1] = [x0 - marge, x1 + marge, z0 - marge, z1 + marge];
        let nx = ((x1 - x0) / pas).ceil() as usize + 1;
        let nz = ((z1 - z0) / pas).ceil() as usize + 1;
        let centre = [(x0 + x1) / 2., (z0 + z1) / 2.];
        let angle = hache(e.graine, 7., 3.) * PI * 2.;
        let mer = [m.cos(angle), m.sin(angle)];
        let mer_debut = (0..c.n).fold(f64::NEG_INFINITY, |d, i| {
            max(
                d,
                (c.x[i] - centre[0]) * mer[0] + (c.z[i] - centre[1]) * mer[1],
            )
        }) + if th.pacifique { 70. } else { 90. };
        let secondaire = (e.secteurs).and_then(|s| {
            let theme = &s.plages.iter().find(|p| p.theme != c.theme)?.theme;
            let palette = Theme::nomme(theme, m)?;
            let palette = if e.organique {
                palette.photo(theme)
            } else {
                palette
            };
            Some((s, theme, palette))
        });
        let theme_second = secondaire.as_ref().map(|(_, theme, _)| theme.as_str());
        let mut partage = (secondaire).map(|(s, theme, palette)| {
            let mut p = Partage::nouveau(c, s, palette, theme);
            p.sol = vec![0; nx * nz];
            p.pigments = vec![0; nx * nz];
            p
        });
        let champ = Champ {
            e,
            m,
            b,
            centre,
            pics: if th.karstique {
                vec![
                    [x0 + 390., z1 - 420., 155., 220., 285.],
                    [x0 + 670., z1 - 620., 130., 180., 190.],
                    [x0 + 920., z1 - 350., 190., 150., 240.],
                    [x1 - 370., z0 + 460., 175., 225., 255.],
                    [x1 - 610., z0 + 710., 125., 160., 175.],
                    [x1 - 900., z0 + 400., 155., 130., 215.],
                    [x1 - 450., z1 - 650., 185., 140., 160.],
                ]
            } else {
                Vec::new()
            },
            eau: th.eau.unwrap_or(f64::NAN),
            littoral: (th.alizes).then(|| Littoral::nouveau(c, th.eau.unwrap_or(f64::NAN))),
            baikal: (th.baikal).then(|| baikal::Plan::nouveau(c, th.eau.unwrap_or(f64::NAN))),
            mer,
            mer_debut,
            // Sans ce champ continu, un mur vertical se dresserait à la limite de l'index.
            fond: (e.organique || c.id == "route-des-cimes").then(|| {
                let pas = max(1., arrondi(18. / c.pas)) as usize;
                let rangs = (0..c.n).step_by(pas);
                let y = rangs
                    .clone()
                    .fold(f64::INFINITY, |y, i| if c.y[i] < y { c.y[i] } else { y });
                Fond {
                    points: rangs
                        .map(|i| [c.x[i], c.y[i], c.z[i]].map(|v| v as f32))
                        .collect(),
                    pas,
                    y: if y.is_finite() { y } else { 0. },
                }
            }),
        };
        let mut hauteurs = Vec::with_capacity(nx * nz);
        let mut distances = Vec::with_capacity(nx * nz);
        for j in 0..nz {
            for i in 0..nx {
                let (x, z) = (x0 + i as f64 * pas, z0 + j as f64 * pas);
                let (h, d) = champ.hauteur(x, z, j * nx + i, partage.as_mut());
                hauteurs.push(h as f32);
                distances.push(d as f32);
            }
        }
        let mut grille = Grille {
            x0,
            z0,
            nx,
            nz,
            pas,
            alterne: e.organique,
            hauteurs,
        };
        if let Some(route) = route {
            degager(route, &mut grille);
        }
        let interroger: &Interroger =
            &|x, z, portee| -> Proche { e.index.interroger(x, z, portee) };
        let lagon = match (e.secteurs, &partage) {
            (Some(secteurs), Some(partage)) if theme_second == Some("corail") => lagon::construire(
                c,
                secteurs,
                interroger,
                &mut lagon::Grille {
                    x0,
                    z0,
                    nx,
                    nz,
                    pas,
                    hauteurs: &mut grille.hauteurs,
                    distances: &distances,
                    poids_sol: &partage.sol,
                    alterne: e.organique,
                },
            ),
            _ => None,
        };
        let ombre = (e.organique && (e.decor_cinema || e.neige_volume || e.horizon.is_some()))
            .then(|| {
                let s = m.unite(th.atmosphere.direction_soleil);
                [s[0], max(0.18, s[1]), s[2]]
            });
        Self {
            e,
            champ,
            grille,
            distances,
            partage,
            lagon,
            etendu,
            ombre,
        }
    }
    fn distance(&self, i: usize, j: usize) -> f64 {
        f64::from(self.distances[j * self.grille.nx + i])
    }
    /// Matière du sol au sens des plantations : 8 terre, 9 roche, 3 neige. Les seuils ne suivent pas le pigment.
    fn classer(&self, th: &Theme, h: f64, d: f64, ny: f64, x: f64, z: f64) -> f64 {
        let (g, organique) = (self.e.graine, self.e.organique);
        let mut mat = if th.volcanique && ny < 0.78 { 9. } else { 8. };
        if th.montagnes {
            let (mut tache, mut fine) = (0.5, 0.5);
            if ((95. ..=164.).contains(&h) && organique) || (h > 232. && h < 322.) {
                let (mut wx, mut wz) = (x, z);
                if organique {
                    let dx = (fbm(x / 190., z / 190., g + 613., 3) - 0.5) * 92.;
                    let dz = (fbm(x / 190. + 9.3, z / 190. - 4.7, g + 617., 3) - 0.5) * 92.;
                    let (px, pz) = ((x + dx) / 62., (z + dz) / 62.);
                    wx = x + dx + (fbm(px, pz, g + 641., 2) - 0.5) * 26.;
                    wz = z + dz + (fbm(px - 5.1, pz + 7.4, g + 647., 2) - 0.5) * 26.;
                    if h <= 164. {
                        fine = fbm(wx / 56., wz / 56., g + 631., 3) * 0.65
                            + fbm(wx / 23. + 4.1, wz / 23. - 2.7, g + 653., 2) * 0.35;
                    }
                }
                if h > 232. {
                    let maille = if organique { 145. } else { 140. };
                    tache = fbm(wx / maille, wz / maille, g + 3., 3);
                }
            }
            if organique {
                let haut = lisse(95., 148. + (fine - 0.5) * 32., h);
                if max(1. - lisse(0.70, 0.88, ny), haut) > 0.55 {
                    mat = 9.;
                }
                let blanc = lisse(232. + 44. * tache, 278. + 44. * tache, h);
                if blanc * lisse(0.52, 0.72, ny) > 0.65 {
                    mat = 3.;
                }
            } else {
                if ny < 0.8 || h > 120. {
                    mat = 9.;
                }
                if h > 250. + 40. * tache && ny > 0.6 {
                    mat = 3.;
                }
            }
        }
        if th.aride {
            mat = if ny < 0.82 { 9. } else { 8. };
        }
        let roche = if organique {
            th.karstique && 1. - lisse(0.66, 0.84, ny) > 0.55
        } else {
            th.karstique && ny < 0.74
        };
        if roche {
            mat = 9.;
        }
        if th.pacifique {
            let eau = th.eau.unwrap_or(f64::NAN);
            let roche = if organique {
                max(
                    1. - lisse(0.74, 0.90, ny),
                    1. - lisse(eau + 2., eau + 8., h),
                ) > 0.55
            } else {
                ny < 0.84 || h < eau + 5.
            };
            if roche {
                mat = 9.;
            }
        }
        if let Some(b) = &self.champ.baikal {
            let rive = b.rive_rocheuse(x, z);
            let roche = if organique {
                let berge = lisse(0.08, 0.28, rive) * lisse(42., 68., d);
                max(berge, 1. - lisse(0.72, 0.88, ny)) > 0.55
            } else {
                (rive > 0.15 && d > 55.) || ny < 0.80
            };
            if roche {
                mat = 9.;
            }
        }
        mat
    }
    /// Pigment du sol, et part que la saison y change.
    fn couleur(&self, h: f64, d: f64, ny: f64, x: f64, z: f64, th: &Theme) -> (Vecteur, f64) {
        let (m, g, organique) = (self.champ.m, self.e.graine, self.e.organique);
        let wx = x + 64. * (bruit(x / 234., z / 234., g + 613.) - 0.5);
        let wz = z + 57. * (bruit(x / 203. + 4.3, z / 203., g + 617.) - 0.5);
        let octaves = if organique { 3 } else { 2 };
        let domaine = fbm(wx / 164., wz / 164., g + 3., octaves);
        let detail = bruit(
            (0.83 * wx + 0.55 * wz) / 77.,
            (-0.55 * wx + 0.83 * wz) / 77.,
            g + 631.,
        );
        let chaud = 0.72 * domaine + 0.28 * detail;
        let rugosite = 0.08 * (detail - 0.5);
        let minerale = th.roche_ou_nan();
        let (mut col, mut roche, mut neige, mut sable);
        (roche, neige, sable) = (0., 0., 0.);
        if th.aride {
            let onde = m.sin(h * 0.16 + bruit(wx / 245., wz / 245., g + 63.) * 3.2);
            let strate = 0.5 + 0.5 * onde;
            col = melange(
                melange(minerale, th.terre, 0.23 + 0.56 * strate),
                th.sable_ou_nan(),
                lisse(0.51, 0.94, ny + rugosite) * (0.42 + 0.46 * chaud),
            );
            roche = 1. - lisse(0.69, 0.91, ny + rugosite);
        } else {
            col = melange(th.herbe, th.terre, 0.63 * lisse(0.33, 0.85, domaine));
            col = melange(col, th.herbe_claire, 0.10 + 0.17 * detail);
            if th.volcanique {
                roche = 1. - lisse(0.67, 0.87, ny + rugosite);
                col = melange(
                    melange(th.terre, minerale, 0.32 + 0.43 * chaud),
                    th.herbe,
                    0.69 * lisse(0.36, 0.79, chaud) * (1. - roche),
                );
            }
            if th.montagnes && organique {
                // Les arêtes raides percent le manteau neigeux.
                let strate =
                    0.5 + 0.5 * m.sin(h * 0.24 + fbm(wx / 88., wz / 88., g + 91., 3) * 7.2);
                let micro = fbm(wx / 28., wz / 28., g + 173., 3);
                let arete = 1. - (bruit(wx / 115., wz / 115., g + 311.) * 2. - 1.).abs();
                roche = max(
                    1. - lisse(0.62, 0.91, ny + rugosite),
                    lisse(72., 148. + (detail - 0.5) * 38., h),
                );
                neige = lisse(225. + 52. * domaine, 325. + 48. * domaine, h)
                    * lisse(0.74, 0.91, ny + (detail - 0.5) * 0.14)
                    * (1. - 0.62 * lisse(0.62, 0.88, arete));
                if roche > 0. {
                    let ton = 0.52 + 0.52 * strate * (0.65 + 0.7 * micro);
                    let mut teinte = minerale.map(|v| v * ton * 1.);
                    teinte[2] = minerale[2] * ton * 1.06;
                    col = melange(col, teinte, roche);
                    roche = 0.;
                }
            } else if th.montagnes {
                roche = max(
                    1. - lisse(0.65, 0.91, ny + rugosite),
                    lisse(83., 165. + (detail - 0.5) * 35., h),
                );
                neige =
                    lisse(220. + 50. * domaine, 295. + 50. * domaine, h) * lisse(0.47, 0.79, ny);
            }
            if th.karstique {
                roche = 1. - lisse(0.60, 0.88, ny + rugosite);
                col = melange(th.herbe, th.herbe_claire, 0.18 + 0.56 * chaud);
            }
            let eau = th.eau.unwrap_or(f64::NAN);
            if th.pacifique {
                roche = max(
                    1. - lisse(0.67, 0.92, ny + rugosite),
                    1. - lisse(eau + 2., eau + 10., h),
                );
                col = melange(th.herbe, th.herbe_claire, 0.25 + 0.54 * chaud);
            }
            if let Some(b) = &self.champ.baikal {
                let rive = b.rive_rocheuse(x, z);
                roche = max(
                    max(roche, lisse(0.07, 0.32, rive) * lisse(40., 74., d)),
                    1. - lisse(0.66, 0.91, ny + rugosite),
                );
            }
            if let Some(l) = &self.champ.littoral {
                sable = lisse(-38., -8. + (detail - 0.5) * 8., l.distance(x, z));
            } else if th.eau.is_some() && !th.pacifique {
                sable = 1. - lisse(eau + 0.6, eau + 5. + (detail - 0.5) * 2., h);
            }
            if let Some(e) = self.e.ecologie {
                let prairie = couleur_prairie(th, col, &e.richesse(x, z));
                let part = lisse(0.57, 0.84, ny)
                    * (1. - roche)
                    * (1. - sable)
                    * if organique { 1. - neige } else { 1. };
                col = melange(col, prairie, part);
            }
            if organique {
                let grain = 0.82 + 0.36 * fbm(wx / 26., wz / 26., g + 809., 2);
                col = col.map(|v| v * grain);
            }
            if roche > 0. {
                let ton = if organique {
                    (0.64 + 0.44 * chaud) * (0.82 + 0.32 * m.sin(h * 0.25 + detail * 4.))
                } else {
                    0.83 + 0.24 * chaud
                };
                col = melange(col, minerale.map(|v| v * ton), roche);
            }
            if sable > 0. {
                col = melange(col, th.sable_ou_nan(), sable);
            }
            if neige > 0. {
                let n = th.neige.unwrap_or([f64::NAN; 3]);
                let blanc = if organique {
                    [
                        n[0] * (0.86 + 0.14 * ny),
                        n[1] * (0.90 + 0.10 * ny),
                        n[2] * (0.95 + 0.05 * ny),
                    ]
                } else {
                    n
                };
                col = melange(col, blanc, neige);
            }
        }
        let saison = if self.e.saison.neige {
            lisse(0.33, 0.69, ny) * (1. - sable)
        } else {
            (1. - roche) * (1. - neige) * (1. - sable) * lisse(0.56, 0.82, ny)
        };
        (col, saison)
    }
    /// Part du soleil cachée par le relief, sur quatre pas vers lui.
    fn ombre(&self, s: Vecteur, x: f64, y: f64, z: f64, ny: f64) -> f64 {
        let biais = 4.5 + 14. * (1. - ny);
        [78., 160., 275., 420.].iter().fold(0., |occ, &dist| {
            let dh =
                self.grille.hauteur(x + s[0] * dist, z + s[2] * dist) - (y + biais + s[1] * dist);
            if dh > 0. {
                max(occ, min(1., dh / (0.30 * dist + 16.)))
            } else {
                occ
            }
        })
    }
    /// Sommet (i, j) de la grille : normale, matière, pigment et part de saison.
    fn sommet(&self, i: usize, j: usize) -> (Vecteur, Vecteur, f64, Vecteur, f64) {
        let g = &self.grille;
        let cle = j * g.nx + i;
        let (x, z) = (g.x0 + i as f64 * g.pas, g.z0 + j as f64 * g.pas);
        let (h, d) = (g.lire(i, j), self.distance(i, j));
        let hx = g.lire((g.nx - 1).min(i + 1), j) - g.lire(i.saturating_sub(1), j);
        let hz = g.lire(i, (g.nz - 1).min(j + 1)) - g.lire(i, j.saturating_sub(1));
        let no = [-hx / (2. * g.pas), 1., -hz / (2. * g.pas)];
        let l = self.champ.m.norme(no);
        let no = no.map(|v| v / l);
        let th = self.e.theme;
        let (part, second) = match &self.partage {
            Some(p) => (f64::from(p.pigments[cle]) / 255., &p.palette),
            None => (0., th),
        };
        let habitat = match &self.partage {
            Some(p) if p.sol[cle] >= 128 => &p.palette,
            _ => th,
        };
        let mat = self.classer(habitat, h, d, no[1], x, z);
        let premier = if part == 1. { second } else { th };
        let (mut col, mut coefficient) = self.couleur(h, d, no[1], x, z, premier);
        if part > 0. && part < 1. {
            let (autre, c) = self.couleur(h, d, no[1], x, z, second);
            col = melange(col, autre, part);
            coefficient += (c - coefficient) * part;
        }
        if let Some(lagon) = &self.lagon {
            let sable = lagon.sable(i as i64, j as i64);
            if sable > 0. {
                col = melange(col, second.sable_ou_nan(), sable);
                coefficient *= 1. - sable;
            }
        }
        if let Some(s) = self.ombre {
            let o = self.ombre(s, x, h, z, no[1]);
            if o > 0.01 {
                col = [
                    col[0] * (1. - 0.26 * o),
                    col[1] * (1. - 0.22 * o),
                    col[2] * (1. - 0.13 * o),
                ];
            }
        }
        ([x, h, z], no, mat, col, coefficient)
    }

    fn terminer(self) -> Terrain<'a> {
        let g = &self.grille;
        let mut nappes = Vec::new();
        for tj in (0..g.nz - 1).step_by(TUILE) {
            for ti in (0..g.nx - 1).step_by(TUILE) {
                nappes.extend(self.tuile(ti, tj));
            }
        }
        nappes.extend(self.lagon.iter().map(|l| l.eau.clone()));
        nappes.extend(self.eau());
        let theme = self.e.theme;
        let second = (self.e.secteurs)
            .and_then(|s| s.plages.iter().find(|p| p.theme != self.e.c.theme))
            .zip(self.partage)
            .map(|(plage, p)| Second {
                poids: p.pigments,
                saison: Profil::nouveau(self.e.saison.id, &plage.theme),
            });
        let [x0, x1, z0, z1] = self.champ.b;
        Terrain {
            relief: Relief::Grille {
                grille: self.grille,
                littoral: self.champ.littoral,
                pont: self.e.pont.cloned(),
            },
            nappes,
            niveau_eau: theme.eau,
            lagon: self.lagon,
            baikal: self.champ.baikal,
            bornes: [x0, z0, x1, z1],
            second,
        }
    }
    fn eau(&self) -> Option<Nappe> {
        if let Some(l) = &self.champ.littoral {
            return Some(l.eau());
        }
        let th = self.e.theme;
        let y = th.eau?;
        let rang = if th.baikal {
            0
        } else if th.pacifique {
            1
        } else {
            2
        };
        let couleur = if self.e.organique {
            [
                [0.025, 0.13, 0.21],
                [0.032, 0.125, 0.18],
                [0.028, 0.155, 0.26],
            ][rang]
        } else {
            [
                [0.055, 0.23, 0.32],
                [0.075, 0.235, 0.29],
                [0.10, 0.30, 0.40],
            ][rang]
        };
        let [x, z] = self.champ.centre;
        let e = 2600.;
        let (coins, genre) = match &self.champ.baikal {
            Some(b) => (b.coins_eau(), "eau"),
            None => (
                [
                    [x - e, z - e],
                    [x + e, z - e],
                    [x + e, z + e],
                    [x - e, z + e],
                ],
                "",
            ),
        };
        let mut nap = Atelier::neuf();
        let k = coins.map(|[x, z]| nap.sommet([x, y, z], [0., 1., 0.], 12., couleur));
        nap.indices.extend([k[0], k[2], k[1], k[0], k[3], k[2]]);
        Some(nap.finir(self.champ.m, genre, false))
    }

    fn tuile(&self, ti: usize, tj: usize) -> Option<Nappe> {
        let g = &self.grille;
        let (fin_i, fin_j) = ((g.nx - 1).min(ti + TUILE), (g.nz - 1).min(tj + TUILE));
        let dans_lagon = |i: usize, j: usize| {
            (self.lagon.as_ref()).is_some_and(|l| l.contient_cellule(i as i64, j as i64))
        };
        let sommets = || (tj..=fin_j).flat_map(|j| (ti..=fin_i).map(move |i| (i, j)));
        let mut jupe = false;
        if self.e.decor_cinema {
            let (proche, loin) = if self.etendu {
                (410., 980.)
            } else {
                (290., 720.)
            };
            if !sommets().any(|(i, j)| self.distance(i, j) <= proche || dans_lagon(i, j)) {
                if !sommets().any(|(i, j)| self.distance(i, j) <= loin) {
                    return None;
                }
                jupe = true;
            }
        }
        // Une tuile hors des abords ne reçoit aucun semis : elle reste comme horizon.
        let horizon = jupe
            || self.e.corridor
                && !sommets().any(|(i, j)| self.distance(i, j) < 420. || dans_lagon(i, j));
        let mut t = Tuile {
            chantier: self,
            ti,
            tj,
            nap: Atelier::neuf(),
            coefficients: Vec::new(),
            sommets: [0; (TUILE + 1) * (TUILE + 1)],
            copies: HashMap::new(),
        };
        let mut reduites = [false; TUILE * TUILE];
        if horizon {
            t.reduire(fin_i, fin_j, if jupe { 26. } else { 3. }, &mut reduites);
        }
        for j in tj..fin_j {
            for i in ti..fin_i {
                if reduites[(j - tj) * TUILE + i - ti] || self.cachee(i, j) {
                    continue;
                }
                let (a, b) = (t.prendre(i, j), t.prendre(i + 1, j));
                let (cc, d) = (t.prendre(i + 1, j + 1), t.prendre(i, j + 1));
                if self.e.organique && (i + j) & 1 != 0 {
                    t.emettre([a, d, b]);
                    t.emettre([b, d, cc]);
                } else {
                    t.emettre([a, cc, b]);
                    t.emettre([a, d, cc]);
                }
            }
        }
        if t.nap.indices.is_empty() {
            return None;
        }
        let coefficients = t.coefficients;
        let genre = if jupe { "panorama" } else { "terrain" };
        let mut nappe = t.nap.finir(self.champ.m, genre, false);
        nappe.horizon = horizon;
        nappe.coefficients_saison = Some(coefficients);
        if !horizon {
            nappe.herbe = self.herbe(&nappe);
        }
        Some(nappe)
    }
    /// Case entièrement sous la chaussée ; le fond du ravin reste visible sous le tablier.
    fn cachee(&self, i: usize, j: usize) -> bool {
        let g = &self.grille;
        let sous_route = [(i, j), (i + 1, j), (i, j + 1), (i + 1, j + 1)]
            .iter()
            .all(|&(i, j)| self.distance(i, j) < 18.);
        sous_route
            && self.e.pont.is_none_or(|p| {
                let dx = g.x0 + (i as f64 + 0.5) * g.pas - p.f.x;
                let dz = g.z0 + (j as f64 + 0.5) * g.pas - p.f.z;
                (dx * p.tx + dz * p.tz).abs() > p.demi + g.pas
                    || (dz * p.tx - dx * p.tz).abs() > 85.
            })
    }
    fn herbe(&self, n: &Nappe) -> Vec<u32> {
        let eau = self.e.theme.eau;
        let aptes: Vec<bool> = n
            .sommets
            .chunks_exact(PAS)
            .map(|s| {
                let (x, y, z) = (f64::from(s[0]), f64::from(s[1]), f64::from(s[2]));
                let littoral = &self.champ.littoral;
                s[9] == 8.
                    && f64::from(s[4]) >= 0.7
                    && eau.is_none_or(|e| y >= e + 2.2)
                    && littoral.as_ref().is_none_or(|l| l.distance(x, z) <= -26.)
                    && (self.lagon.as_ref()).is_none_or(|l| !l.niveau_eau_a(x, z).is_finite())
            })
            .collect();
        (0..)
            .step_by(3)
            .zip(n.indices.chunks_exact(3))
            .filter(|(_, t)| t.iter().all(|&i| aptes[i as usize]))
            .map(|(k, _)| k)
            .collect()
    }
}

/// Tuile en cours : ses sommets naissent à la première demande.
struct Tuile<'t, 'e, 'a> {
    chantier: &'t Chantier<'e, 'a>,
    ti: usize,
    tj: usize,
    nap: Atelier,
    coefficients: Vec<u8>,
    /// Rang du sommet plus un, zéro s'il manque encore.
    sommets: [u32; (TUILE + 1) * (TUILE + 1)],
    /// Copies d'un sommet sous une autre matière.
    copies: HashMap<(u32, u32), u32>,
}
impl Tuile<'_, '_, '_> {
    fn prendre(&mut self, i: usize, j: usize) -> u32 {
        let local = (j - self.tj) * (TUILE + 1) + i - self.ti;
        if self.sommets[local] == 0 {
            let (p, no, mat, col, coefficient) = self.chantier.sommet(i, j);
            self.sommets[local] = self.nap.sommet(p, no, mat, col) + 1;
            self.coefficients.push(octet(arrondi(255. * coefficient)));
        }
        self.sommets[local] - 1
    }
    fn matiere(&self, v: u32) -> f32 {
        self.nap.sommets[v as usize * PAS + 9]
    }
    /// Un triangle n'interpole jamais deux matières : elles passeraient par une troisième.
    fn emettre(&mut self, t: [u32; 3]) {
        let [m0, m1, m2] = t.map(|v| self.matiere(v));
        let t = if !self.chantier.e.organique || (m0 == m1 && m1 == m2) {
            t
        } else {
            let mat = if m0 != m1 && m0 != m2 && m1 == m2 {
                m1
            } else {
                m0
            };
            t.map(|v| self.avec_matiere(v, mat))
        };
        self.nap.indices.extend(t);
    }
    fn avec_matiere(&mut self, v: u32, mat: f32) -> u32 {
        if self.matiere(v) == mat {
            return v;
        }
        let cle = (v, mat as u32);
        if let Some(&k) = self.copies.get(&cle) {
            return k;
        }
        let depart = v as usize * PAS;
        let s: [f64; PAS] = std::array::from_fn(|k| f64::from(self.nap.sommets[depart + k]));
        let k = self.nap.sommet(
            [s[0], s[1], s[2]],
            [s[3], s[4], s[5]],
            f64::from(mat),
            [s[10], s[11], s[12]],
        );
        self.coefficients.push(self.coefficients[v as usize]);
        self.copies.insert(cle, k);
        k
    }
    /// Remplace les plaques lointaines presque planes par seize triangles. Leur bord reste découpé comme le voisin fin.
    fn reduire(&mut self, fin_i: usize, fin_j: usize, tolerance: f64, reduites: &mut [bool]) {
        let g = &self.chantier.grille;
        for j in (self.tj..).step_by(4).take_while(|j| j + 4 <= fin_j) {
            for i in (self.ti..).step_by(4).take_while(|i| i + 4 <= fin_i) {
                let y = g.lire(i, j);
                let gx = (g.lire(i + 4, j) - y) / 4.;
                let gz = (g.lire(i, j + 4) - y) / 4.;
                let plane = (0..=4).all(|b| {
                    (0..=4).all(|a| {
                        let plan = y + a as f64 * gx + b as f64 * gz;
                        (g.lire(i + a, j + b) - plan).abs() <= tolerance
                    })
                });
                if !plane {
                    continue;
                }
                let m = self.prendre(i + 2, j + 2);
                for a in 0..4 {
                    let bords = [
                        [(i + a + 1, j), (i + a, j)],
                        [(i, j + a), (i, j + a + 1)],
                        [(i + a, j + 4), (i + a + 1, j + 4)],
                        [(i + 4, j + a + 1), (i + 4, j + a)],
                    ];
                    for [p, q] in bords {
                        let (p, q) = (self.prendre(p.0, p.1), self.prendre(q.0, q.1));
                        self.emettre([m, p, q]);
                    }
                    let debut = (j - self.tj + a) * TUILE + i - self.ti;
                    reduites[debut..debut + 4].fill(true);
                }
            }
        }
    }
}
