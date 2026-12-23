//! Bassin de la Baie-du-Corail sur le parcours Karst et Lagon, traduit de `src/lagon.js`.
use super::secteurs::Secteurs;
use crate::circuit::{Maths, Parcours, arrondi, max, min};
use crate::decor::calcul::lisse;
use crate::decor::nappe::Atelier;
use crate::decor::{Interroger, Nappe, Proche};
use std::f64::consts::SQRT_2;

const LONG: f64 = 230.;
const LARGE: f64 = 99.;

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Place {
    pub x: f64,
    pub y: f64,
    pub z: f64,
    pub cap: f64,
}
/// Points du lagon où poser phare et voiliers.
#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Reperes {
    pub rive: Option<Place>,
    pub mouillage: Option<Place>,
}
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Site {
    pub x: f64,
    pub z: f64,
    pub s: f64,
    pub cap: f64,
    pub tx: f64,
    pub tz: f64,
    pub niveau: f64,
}
/// Grille du terrain. Le lagon creuse `hauteurs`.
pub struct Grille<'a> {
    pub x0: f64,
    pub z0: f64,
    pub nx: usize,
    pub nz: usize,
    pub pas: f64,
    pub hauteurs: &'a mut [f32],
    /// Distance de chaque sommet à l'axe.
    pub distances: &'a [f32],
    pub poids_sol: &'a [u8],
    /// Diagonales alternées d'une case à l'autre.
    pub alterne: bool,
}
/// Portion de la grille couverte par le lagon.
#[derive(Clone, Copy, Debug, PartialEq)]
struct Fenetre {
    x0: f64,
    z0: f64,
    pas: f64,
    nx: usize,
    i0: i64,
    i1: i64,
    j0: i64,
    j1: i64,
    largeur: usize,
    alterne: bool,
}
impl Fenetre {
    /// Rang dans les tableaux du lagon.
    fn masque(&self, i: i64, j: i64) -> usize {
        (j - self.j0) as usize * self.largeur + (i - self.i0) as usize
    }
    /// Rang dans la grille du terrain.
    fn grille(&self, i: i64, j: i64) -> usize {
        j as usize * self.nx + i as usize
    }
    fn sommets(&self) -> impl Iterator<Item = (i64, i64)> + use<> {
        let Self { i0, i1, j0, j1, .. } = *self;
        (j0..=j1).flat_map(move |j| (i0..=i1).map(move |i| (i, j)))
    }
    fn contient(&self, i: i64, j: i64) -> bool {
        i >= self.i0 && i <= self.i1 && j >= self.j0 && j <= self.j1
    }
    fn case(&self, i: i64, j: i64) -> bool {
        i >= self.i0 && i < self.i1 && j >= self.j0 && j < self.j1
    }
    /// Case dont la diagonale est retournée.
    fn inversee(&self, i: i64, j: i64) -> bool {
        self.alterne && (i + j) & 1 != 0
    }
    /// Sommets reliés à celui-ci par une arête du maillage, dans l'ordre d'origine.
    fn voisins(&self, i: i64, j: i64) -> impl Iterator<Item = (i64, i64)> {
        const VOISINS: [(i64, i64); 8] = [
            (-1, 0),
            (1, 0),
            (0, -1),
            (0, 1),
            (-1, -1),
            (1, 1),
            (-1, 1),
            (1, -1),
        ];
        let nombre = match (self.alterne, self.inversee(i, j)) {
            (_, true) => 4,
            (true, false) => 8,
            (false, false) => 6,
        };
        VOISINS
            .into_iter()
            .take(nombre)
            .filter(move |(di, dj)| self.contient(i + di, j + dj))
    }
}
#[derive(Clone, Debug, PartialEq)]
pub struct Lagon {
    pub site: Site,
    pub reperes: Reperes,
    pub eau: Nappe,
    fenetre: Fenetre,
    /// Champ positif sous l'eau.
    signe: Vec<f32>,
    sable: Vec<u8>,
}

fn choisir_site(c: &Parcours, secteurs: &Secteurs, interroger: &Interroger) -> Option<Site> {
    let m = c.maths;
    let mut meilleur = None;
    let mut score_max = f64::NEG_INFINITY;
    let pas = max(1., arrondi(95. / c.pas)) as usize;
    for i in (0..c.n).step_by(pas) {
        let plage = secteurs.plage(i);
        let s = i as f64 * c.pas;
        if plage.theme != "corail" || min(s - plage.debut, plage.fin - s) < LONG + 50. {
            continue;
        }
        let cap = c.cap.lire(i);
        let (tx, tz) = (m.cos(cap), m.sin(cap));
        for cote in [-1., 1.] {
            let x = c.x.lire(i) - tz * cote * 119.;
            let z = c.z.lire(i) + tx * cote * 119.;
            // Une véritable étendue libre, même si une autre boucle s'en approche.
            let mut score = f64::INFINITY;
            for along in [-150., 0., 150.] {
                for travers in [-38., 38.] {
                    let q = interroger(
                        x + along * tx - travers * tz,
                        z + along * tz + travers * tx,
                        235.,
                    );
                    score = match q {
                        Proche { i: Some(i), .. } if secteurs.plage(i).theme != "corail" => {
                            f64::NEG_INFINITY
                        }
                        Proche { i: Some(_), d } => min(score, d),
                        _ => min(score, 235.),
                    };
                }
            }
            // À dégagement égal, préférer un axe peu incliné.
            let pente = c.pente.lire(i);
            score -= if pente.is_nan() { 0. } else { pente }.abs() * 100.;
            if score > score_max {
                score_max = score;
                meilleur = Some(Site {
                    x,
                    z,
                    s,
                    cap,
                    tx,
                    tz,
                    niveau: c.y.lire(i) - 3.2,
                });
            }
        }
    }
    meilleur
}

/// Creuse le lagon et dessine son eau ; `None` et terrain intact sans place ni eau.
pub fn construire(
    c: &Parcours,
    secteurs: &Secteurs,
    interroger: &Interroger,
    grille: &mut Grille,
) -> Option<Lagon> {
    if !secteurs.plages.iter().any(|p| p.theme == "corail") {
        return None;
    }
    let site = choisir_site(c, secteurs, interroger)?;
    // Diamètre d'un triangle et pas de l'axe compris : aucun triangle modifié n'atteint le dégagement d'une route.
    let garde = emprise(c) + SQRT_2 * grille.pas + c.pas + 4.;
    let f = fenetre(&site, grille)?;
    let anciens: Vec<f32> = f
        .sommets()
        .map(|(i, j)| grille.hauteurs[f.grille(i, j)])
        .collect();
    let (signe, sable, mouillage) = creuser(c.maths, &site, &f, garde, grille);
    let eau = eau(c.maths, &site, &f, &signe, grille.hauteurs);
    if eau.indices.is_empty() {
        for ((i, j), y) in f.sommets().zip(anciens) {
            grille.hauteurs[f.grille(i, j)] = y;
        }
        return None;
    }
    Some(Lagon {
        reperes: Reperes {
            rive: rive(&site, &f, &signe, garde, grille),
            mouillage,
        },
        site,
        eau,
        fenetre: f,
        signe,
        sable,
    })
}
/// Plus grande demi-largeur occupée par la route.
fn emprise(c: &Parcours) -> f64 {
    let demi = c.largeur / 2.;
    let depart = if demi == 0. || demi.is_nan() {
        6.
    } else {
        demi
    };
    let colonnes = [&c.limite_g, &c.limite_d, &c.largeur_g, &c.largeur_d];
    colonnes
        .into_iter()
        .flat_map(|k| k.iter().take(c.n))
        .filter(|v| !v.is_nan())
        .fold(depart, |a, &v| max(a, v))
}
fn fenetre(site: &Site, g: &Grille) -> Option<Fenetre> {
    let rx = 1.27 * (site.tx.abs() * LONG + site.tz.abs() * LARGE);
    let rz = 1.27 * (site.tz.abs() * LONG + site.tx.abs() * LARGE);
    let bornes = |centre: f64, rayon: f64, origine: f64, n: usize| {
        let n = n as f64;
        let bas = max(
            0.,
            min(n - 2., ((centre - rayon - origine) / g.pas).floor()),
        );
        let haut = max(
            bas + 1.,
            min(n - 1., ((centre + rayon - origine) / g.pas).ceil()),
        );
        (bas as i64, haut as i64)
    };
    let (i0, i1) = bornes(site.x, rx, g.x0, g.nx);
    let (j0, j1) = bornes(site.z, rz, g.z0, g.nz);
    let f = Fenetre {
        x0: g.x0,
        z0: g.z0,
        pas: g.pas,
        nx: g.nx,
        i0,
        i1,
        j0,
        j1,
        largeur: (i1 - i0 + 1) as usize,
        alterne: g.alterne,
    };
    let fin = f.grille(i1, j1);
    let tient = (i1 as usize) < g.nx
        && fin < g.hauteurs.len()
        && fin < g.distances.len()
        && fin < g.poids_sol.len();
    tient.then_some(f)
}

fn creuser(
    m: Maths,
    site: &Site,
    f: &Fenetre,
    garde: f64,
    g: &mut Grille,
) -> (Vec<f32>, Vec<u8>, Option<Place>) {
    let (mut signe, mut sable) = (Vec::new(), Vec::new());
    let mut mouillage = None;
    let mut score_min = f64::INFINITY;
    for (i, j) in f.sommets() {
        let k = f.grille(i, j);
        let (x, z) = (g.x0 + i as f64 * g.pas, g.z0 + j as f64 * g.pas);
        let (dx, dz) = (x - site.x, z - site.z);
        let u = (dx * site.tx + dz * site.tz) / LONG;
        let v = (-dx * site.tz + dz * site.tx) / LARGE;
        let rayon = m.hypot(u, v) * (1. + 0.045 * m.sin(u * 5. + v * 3.));
        let distance = f64::from(g.distances[k]);
        let sol = f64::from(g.poids_sol[k]) / 255.;
        let acces = lisse(garde, garde + 23., distance) * lisse(0.58, 0.94, sol);
        let poids = acces * (1. - lisse(1.09, 1.25, rayon));
        let mut grain = 0;
        if poids > 0. {
            let fond =
                site.niveau - 17. * (1. - lisse(0.38, 1., rayon)) + 3.4 * lisse(1., 1.13, rayon);
            let h = f64::from(g.hauteurs[k]);
            g.hauteurs[k] = (h + (fond - h) * poids) as f32;
            grain = arrondi(255. * poids * lisse(0.61, 0.91, rayon)) as u8;
        }
        sable.push(grain);
        let eau = min(
            min(
                min(
                    site.niveau - f64::from(g.hauteurs[k]),
                    (1.055 - rayon) * LARGE,
                ),
                distance - garde,
            ),
            (sol - 0.62) * LARGE,
        ) as f32;
        signe.push(eau);
        if eau > 5. && distance < 153. {
            let score = m.hypot(dx, dz);
            if score < score_min {
                score_min = score;
                mouillage = Some(Place {
                    x,
                    y: site.niveau,
                    z,
                    cap: site.cap,
                });
            }
        }
    }
    (signe, sable, mouillage)
}

/// Coin d'un triangle d'eau : position, champ de présence et profondeur.
#[derive(Clone, Copy)]
struct Coin {
    x: f64,
    z: f64,
    d: f64,
    fond: f64,
}
/// Eau dessinée là où le champ interpolé est positif.
fn eau(m: Maths, site: &Site, f: &Fenetre, signe: &[f32], hauteurs: &[f32]) -> Nappe {
    let coin = |i: i64, j: i64| Coin {
        x: f.x0 + i as f64 * f.pas,
        z: f.z0 + j as f64 * f.pas,
        d: f64::from(signe[f.masque(i, j)]),
        fond: site.niveau - f64::from(hauteurs[f.grille(i, j)]),
    };
    let mut nappe = Atelier::neuf();
    let mut triangle = |points: [Coin; 3]| {
        if points.iter().all(|p| p.d <= 0.) {
            return;
        }
        let mut polygone = Vec::with_capacity(4);
        for (i, p) in points.iter().enumerate() {
            let q = &points[(i + 1) % 3];
            if p.d > 0. {
                polygone.push([p.x, p.z, p.fond]);
            }
            if (p.d > 0.) != (q.d > 0.) {
                let u = p.d / (p.d - q.d);
                polygone.push([
                    p.x + (q.x - p.x) * u,
                    p.z + (q.z - p.z) * u,
                    p.fond + (q.fond - p.fond) * u,
                ]);
            }
        }
        let rangs: Vec<u32> = polygone
            .into_iter()
            .map(|[x, z, fond]| {
                let d = lisse(0., 14., fond);
                let couleur = [0.27 - 0.23 * d, 0.70 - 0.32 * d, 0.62 - 0.15 * d];
                nappe.sommet([x, site.niveau, z], [0., 1., 0.], 12., couleur)
            })
            .collect();
        for bout in rangs.windows(2).skip(1) {
            nappe.indices.extend([rangs[0], bout[0], bout[1]]);
        }
    };
    for j in f.j0..f.j1 {
        for i in f.i0..f.i1 {
            let (a, b) = (coin(i, j), coin(i + 1, j));
            let (c, d) = (coin(i + 1, j + 1), coin(i, j + 1));
            if f.inversee(i, j) {
                triangle([a, d, b]);
                triangle([b, d, c]);
            } else {
                triangle([a, c, b]);
                triangle([a, d, c]);
            }
        }
    }
    nappe.finir(m, "eau", false)
}

/// Place du phare : un sommet émergé, voisin direct d'un triangle humide.
fn rive(site: &Site, f: &Fenetre, signe: &[f32], garde: f64, g: &Grille) -> Option<Place> {
    let mut meilleure = None;
    let mut score_min = f64::INFINITY;
    for (i, j) in f.sommets() {
        let (k, ici) = (f.grille(i, j), f64::from(signe[f.masque(i, j)]));
        let y = f64::from(g.hauteurs[k]);
        let haut = y - site.niveau;
        if haut < 0.25 || ici > 0. || haut > 6. || f64::from(g.distances[k]) < garde + 8. {
            continue;
        }
        let (mut distance, mut denivele) = (f64::INFINITY, 0.);
        for (di, dj) in f.voisins(i, j) {
            let longueur = if di != 0 && dj != 0 { SQRT_2 } else { 1. };
            let voisin = f64::from(signe[f.masque(i + di, j + dj)]);
            if voisin > 0. {
                distance = min(distance, f.pas * longueur * -ici / (voisin - ici));
            }
            let h = f64::from(g.hauteurs[f.grille(i + di, j + dj)]);
            denivele = max(denivele, (h - y).abs() / longueur);
        }
        if !distance.is_finite() {
            continue;
        }
        let score = distance + denivele + (haut - 1.6).abs() * 8.;
        if score < score_min {
            score_min = score;
            meilleure = Some(Place {
                x: f.x0 + i as f64 * f.pas,
                y,
                z: f.z0 + j as f64 * f.pas,
                cap: site.cap,
            });
        }
    }
    meilleure
}

impl Lagon {
    /// Niveau de l'eau dessinée à cet endroit, NaN à sec.
    pub fn niveau_eau_a(&self, x: f64, z: f64) -> f64 {
        let f = &self.fenetre;
        let (fi, fj) = ((x - f.x0) / f.pas, (z - f.z0) / f.pas);
        let (i, j) = (fi.floor(), fj.floor());
        let (u, v) = (fi - i, fj - j);
        let (i, j) = (i as i64, j as i64);
        if fi.is_nan() || fj.is_nan() || !f.case(i, j) {
            return f64::NAN;
        }
        let k = f.masque(i, j);
        let [a, b, d, c] =
            [k, k + 1, k + f.largeur, k + f.largeur + 1].map(|k| f64::from(self.signe[k]));
        let champ = if f.inversee(i, j) {
            if u + v <= 1. {
                a + (b - a) * u + (d - a) * v
            } else {
                c + (d - c) * (1. - u) + (b - c) * (1. - v)
            }
        } else if u >= v {
            a + (b - a) * u + (c - b) * v
        } else {
            a + (c - d) * u + (d - a) * v
        };
        if champ > 0. {
            self.site.niveau
        } else {
            f64::NAN
        }
    }
    /// Niveau offert aux animaux du rivage : dans l'eau ou sur un sommet voisin.
    pub fn niveau_habitat_a(&self, x: f64, z: f64) -> f64 {
        if self.niveau_eau_a(x, z).is_finite() {
            return self.site.niveau;
        }
        let f = &self.fenetre;
        let (i, j) = (arrondi((x - f.x0) / f.pas), arrondi((z - f.z0) / f.pas));
        if i.is_nan() || j.is_nan() {
            return f64::NAN;
        }
        let (i, j) = (i as i64, j as i64);
        let humide = f.contient(i, j)
            && f.voisins(i, j)
                .any(|(di, dj)| self.signe[f.masque(i + di, j + dj)] > 0.);
        if humide { self.site.niveau } else { f64::NAN }
    }
    pub fn contient_cellule(&self, i: i64, j: i64) -> bool {
        self.fenetre.case(i, j)
    }
    /// Part de sable sur un sommet de la grille.
    pub fn sable(&self, i: i64, j: i64) -> f64 {
        if self.fenetre.contient(i, j) {
            f64::from(self.sable[self.fenetre.masque(i, j)]) / 255.
        } else {
            0.
        }
    }
}
