//! Grille de quatre mètres le long du tracé : distances, relief, eau, obstacles et zones interdites aux animaux.
use super::especes::Habitat;
use super::formes::{borner, carre};
use crate::circuit::{Ouvrage, Parcours, Zone, arrondi, max, min};
use crate::couverts;
use ferro::fmath::{
    hypot2, hypot3,
    v8::{cos, sin},
};
use std::f64::consts::SQRT_2;

pub(super) const CASE: f64 = 4.;
pub(super) const DEMI_CASE: f64 = 2.9;
pub(super) const GARDE_BORD: f64 = 4.;
pub(super) const D_MIN: f64 = 8.;
/// Portée de la grille autour de l'axe, et part mesurée exactement.
const PORTEE: f64 = 180.;
const R_EXACT: f64 = 96.;
const OBSTACLE: u8 = 1;
const ENCEINTE: u8 = 2;
const TUNNEL: u8 = 4;
const DEGAGEMENT: u8 = 8;
const R_ENCEINTE: f64 = 140.;
const R_TUNNEL: f64 = 70.;

/// Nappe du terrain, une hauteur par nœud.
#[derive(Clone, Copy, Debug)]
pub struct Maillage<'a> {
    pub x0: f64,
    pub z0: f64,
    pub pas: f64,
    pub nx: usize,
    pub nz: usize,
    /// La diagonale change de sens d'une case à l'autre.
    pub alterne: bool,
    pub h: &'a [f64],
}
/// Réponse du terrain en un point (x, z).
pub type Champ<'a> = &'a dyn Fn(f64, f64) -> f64;
#[derive(Clone, Copy)]
pub enum Sol<'a> {
    Maillage(Maillage<'a>),
    Fonction(Champ<'a>),
}
impl Sol<'_> {
    /// Hauteur du triangle dessiné sous un point.
    pub fn hauteur(&self, x: f64, z: f64) -> f64 {
        let t = match self {
            Self::Maillage(t) => t,
            Self::Fonction(f) => return f(x, z),
        };
        let (fi, fj) = ((x - t.x0) / t.pas, (z - t.z0) / t.pas);
        let i = borner(fi.floor(), 0., t.nx as f64 - 2.);
        let j = borner(fj.floor(), 0., t.nz as f64 - 2.);
        let (u, v) = (borner(fi - i, 0., 1.), borner(fj - j, 0., 1.));
        let (i, j) = (i as usize, j as usize);
        let k = j * t.nx + i;
        let h = |k: usize| t.h.get(k).copied().unwrap_or(f64::NAN);
        let (a, b, d, e) = (h(k), h(k + 1), h(k + t.nx), h(k + t.nx + 1));
        if t.alterne && (i + j) & 1 == 1 {
            return if u + v <= 1. {
                a + (b - a) * u + (d - a) * v
            } else {
                e + (d - e) * (1. - u) + (b - e) * (1. - v)
            };
        }
        if u >= v {
            a + (b - a) * u + (e - b) * v
        } else {
            a + (e - d) * u + (d - a) * v
        }
    }
}
/// Baie fermée dont le plan d'eau n'est pas au niveau général.
#[derive(Clone, Copy)]
pub struct Lagon<'a> {
    /// Abscisse du circuit en face de la baie.
    pub s: f64,
    pub niveau: f64,
    pub cap: f64,
    pub mouillage: Option<[f64; 2]>,
    /// Niveau de l'eau, non fini hors de la baie.
    pub eau: Champ<'a>,
    /// Même question pour l'habitat ; absent quand le décor n'a pas de niveau d'eau local.
    pub habitat: Option<Champ<'a>>,
}
/// Objet du décor posé au sol.
#[derive(Clone, Copy, Debug)]
pub struct Obstacle<'a> {
    pub forme: &'a str,
    /// Collision de roche.
    pub roche: bool,
    pub couvre_sol: bool,
    pub matiere: f64,
    pub p: [f64; 3],
    pub s: [f64; 3],
    pub cap: f64,
}
/// Ce que les animaux lisent du décor.
#[derive(Clone, Copy)]
pub struct Decor<'a> {
    pub sol: Sol<'a>,
    /// Niveau général de l'eau.
    pub eau: Option<f64>,
    pub lagon: Option<Lagon<'a>>,
    pub obstacles: &'a [Obstacle<'a>],
    /// Pied des arbres, x et z.
    pub arbres: &'a [[f64; 2]],
    /// Abscisses des stands et tribunes, relatives au départ.
    pub enceinte: Option<Zone>,
}

/// Chaussée d'un côté de l'axe. Seuls les tracés explicites ont une largeur par côté.
pub(super) fn demi_largeur(c: &Parcours, i: usize, droite: bool) -> f64 {
    let largeurs = if droite { &c.largeur_d } else { &c.largeur_g };
    match largeurs.get(i) {
        Some(&largeur) => largeur,
        None => demi_piste(c),
    }
}
/// Demi-largeur générale, 5 m à défaut.
fn demi_piste(c: &Parcours) -> f64 {
    if c.largeur.is_nan() || c.largeur == 0. {
        5.
    } else {
        c.largeur / 2.
    }
}

/// Bornes, en cases, d'une ligne de la grille et rang de sa case d'abscisse nulle.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Ligne {
    pub premier: i32,
    pub fin: i32,
    pub depart: i32,
}
#[derive(Clone, Debug, PartialEq)]
pub struct Grille {
    pub x0: f64,
    pub z0: f64,
    pub nx: i32,
    pub nz: i32,
    pub lignes: Vec<Ligne>,
    /// Distance à l'axe, demi-largeur de piste la plus proche et hauteur du sol.
    pub d: Vec<f32>,
    pub bords: Vec<f32>,
    pub h: Vec<f32>,
    /// Composante verticale de la normale, sur 255.
    pub ny: Vec<u8>,
    pub arbres: Vec<u8>,
    pub interdit: Vec<u8>,
    pub eau: f64,
    /// Cases baignées par le lagon, un bit chacune, et niveau de celui-ci.
    pub eau_locale: Option<Vec<u32>>,
    pub niveau_lagon: f64,
}
fn cases(v: f64) -> i32 {
    v.floor() as i32
}
/// Rang d'une case d'une ligne ; une ligne vide peut donner un départ négatif.
fn rang(l: Ligne, i: i32) -> usize {
    usize::try_from(l.depart + i).unwrap_or(usize::MAX)
}
impl Grille {
    pub fn nouvelle(c: &Parcours, decor: &Decor) -> Self {
        let mut g = Self::allouer(c, decor);
        g.distances(c);
        g.degager(c);
        g.etendre();
        g.relever(decor);
        g.encombrer(decor);
        g.interdire(c, decor);
        g
    }
    /// Chaque ligne ne garde que le corridor utile au circuit.
    fn allouer(c: &Parcours, decor: &Decor) -> Self {
        let bornes = |t: &[f64]| {
            t.iter()
                .fold((f64::INFINITY, f64::NEG_INFINITY), |(a, b), &v| {
                    (if v < a { v } else { a }, if v > b { v } else { b })
                })
        };
        let ((ax0, ax1), (az0, az1)) = (bornes(&c.x), bornes(&c.z));
        let (x0, z0) = (ax0 - PORTEE, az0 - PORTEE);
        let nx = ((ax1 - ax0 + 2. * PORTEE) / CASE).ceil() as i32;
        let nz = ((az1 - az0 + 2. * PORTEE) / CASE).ceil() as i32;
        let vide = Ligne {
            premier: nx,
            fin: 0,
            depart: 0,
        };
        let mut lignes = vec![vide; nz.max(0) as usize];
        let rayon = (PORTEE / CASE).ceil() as i32 + 1;
        for (x, z) in c.x.iter().zip(c.z.iter()) {
            let (i, j) = (cases((x - x0) / CASE), cases((z - z0) / CASE));
            let (gauche, droite) = ((i - rayon).max(0), nx.min(i + rayon + 1));
            for l in (j - rayon).max(0)..nz.min(j + rayon + 1) {
                let l = &mut lignes[l as usize];
                l.premier = l.premier.min(gauche);
                l.fin = l.fin.max(droite);
            }
        }
        let mut total = 0;
        for l in &mut lignes {
            l.depart = total - l.premier;
            total += (l.fin - l.premier).max(0);
        }
        let n = total as usize;
        let demi = demi_piste(c) as f32;
        Self {
            x0,
            z0,
            nx,
            nz,
            lignes,
            d: vec![1e10; n],
            bords: vec![demi; n],
            h: vec![0.; n],
            ny: vec![0; n],
            arbres: vec![0; n],
            interdit: vec![0; n],
            eau: decor.eau.unwrap_or(-1e5),
            eau_locale: (decor.lagon)
                .filter(|l| l.habitat.is_some())
                .map(|_| vec![0; n.div_ceil(32)]),
            niveau_lagon: decor.lagon.map_or(f64::NAN, |l| l.niveau),
        }
    }
    fn milieu(&self, i: i32, j: i32) -> [f64; 2] {
        [
            self.x0 + (f64::from(i) + 0.5) * CASE,
            self.z0 + (f64::from(j) + 0.5) * CASE,
        ]
    }
    /// Colonne et ligne d'un point, hors grille comprises.
    fn place(&self, x: f64, z: f64) -> (i32, i32) {
        (cases((x - self.x0) / CASE), cases((z - self.z0) / CASE))
    }
    /// Carré de la distance exacte à l'axe et bord de piste du même côté.
    fn distances(&mut self, c: &Parcours) {
        let r = (R_EXACT / CASE).ceil() as i32;
        let r2 = R_EXACT * R_EXACT;
        for s in 0..c.n {
            let (px, pz) = (c.x[s], c.z[s]);
            let (ci, cj) = self.place(px, pz);
            let (sa, ca) = (sin(c.cap[s]), cos(c.cap[s]));
            for j in (cj - r).max(0)..=(self.nz - 1).min(cj + r) {
                let ligne = self.lignes[j as usize];
                for i in (ci - r).max(0)..=(self.nx - 1).min(ci + r) {
                    let [x, z] = self.milieu(i, j);
                    let (dx, dz) = (x - px, z - pz);
                    let dd = dx * dx + dz * dz;
                    let k = rang(ligne, i);
                    let Some(d) = self.d.get_mut(k) else {
                        continue;
                    };
                    if dd < r2 && dd < f64::from(*d) {
                        *d = dd as f32;
                        let droite = -sa * dx + ca * dz >= 0.;
                        self.bords[k] = demi_largeur(c, s, droite) as f32;
                    }
                }
            }
        }
        for d in &mut self.d {
            let v = f64::from(*d);
            *d = if v < r2 { v.sqrt() } else { 1e5 } as f32;
        }
    }
    /// Garde au-delà des limites de conduite.
    fn degager(&mut self, c: &Parcours) {
        for s in 0..c.n {
            let limite = max(c.limite_g[s], c.limite_d[s]) + GARDE_BORD + DEMI_CASE;
            if limite <= D_MIN + DEMI_CASE {
                continue;
            }
            let (cx, cz) = (c.x[s], c.z[s]);
            let (ci, cj) = self.place(cx, cz);
            let r = (limite / CASE).ceil() as i32;
            for j in (cj - r).max(0)..=(self.nz - 1).min(cj + r) {
                let ligne = self.lignes[j as usize];
                for i in ligne.premier.max(ci - r)..=(ligne.fin - 1).min(ci + r) {
                    let [x, z] = self.milieu(i, j);
                    if carre(x - cx) + carre(z - cz) < limite * limite {
                        self.interdit[rang(ligne, i)] |= DEGAGEMENT;
                    }
                }
            }
        }
    }
    /// Marque les cases d'un disque, bord compris. Comme l'original, un disque plus large que le corridor déborde sur
    /// les cases rangées avant et après la ligne.
    fn disque(&mut self, [cx, cz]: [f64; 2], rayon: f64, marque: u8) {
        let (ci, cj) = self.place(cx, cz);
        let r = (rayon / CASE).ceil() as i32;
        for j in (cj - r).max(0)..=(self.nz - 1).min(cj + r) {
            let ligne = self.lignes[j as usize];
            for i in (ci - r).max(0)..=(self.nx - 1).min(ci + r) {
                let [x, z] = self.milieu(i, j);
                let (dx, dz) = (x - cx, z - cz);
                if dx * dx + dz * dz <= rayon * rayon
                    && let Some(case) = self.interdit.get_mut(rang(ligne, i))
                {
                    *case |= marque;
                }
            }
        }
    }
    /// Au-delà de la part exacte : chanfrein en deux passes.
    fn etendre(&mut self) {
        let diagonale = CASE * SQRT_2;
        for sens in [1, -1] {
            for n in 0..self.nz {
                let j = if sens == 1 { n } else { self.nz - 1 - n };
                let ligne = self.lignes[j as usize];
                let voisine = usize::try_from(j - sens)
                    .ok()
                    .and_then(|j| self.lignes.get(j).copied());
                for n in 0..(ligne.fin - ligne.premier).max(0) {
                    let i = if sens == 1 {
                        ligne.premier + n
                    } else {
                        ligne.fin - 1 - n
                    };
                    let k = rang(ligne, i);
                    let mut v = f64::from(self.d[k]);
                    if n > 0 {
                        v = min(v, f64::from(self.d[rang(ligne, i - sens)]) + CASE);
                    }
                    if let Some(l) = voisine {
                        for (i, pas) in [(i, CASE), (i - 1, diagonale), (i + 1, diagonale)] {
                            if i >= l.premier && i < l.fin {
                                v = min(v, f64::from(self.d[rang(l, i)]) + pas);
                            }
                        }
                    }
                    self.d[k] = v as f32;
                }
            }
        }
    }
    /// Sol, eau locale et pente.
    fn relever(&mut self, decor: &Decor) {
        let habitat = decor.lagon.and_then(|l| l.habitat);
        for j in 0..self.nz {
            let ligne = self.lignes[j as usize];
            for i in ligne.premier..ligne.fin {
                let k = rang(ligne, i);
                if f64::from(self.d[k]) <= PORTEE {
                    let [x, z] = self.milieu(i, j);
                    self.h[k] = decor.sol.hauteur(x, z) as f32;
                    if let (Some(eau), Some(habitat)) = (&mut self.eau_locale, habitat)
                        && habitat(x, z).is_finite()
                    {
                        eau[k >> 5] |= 1 << (k & 31);
                    }
                }
            }
        }
        for paire in 1..self.lignes.len() {
            let (l, m) = (self.lignes[paire - 1], self.lignes[paire]);
            for i in l.premier.max(m.premier)..(l.fin - 1).min(m.fin) {
                let (k, voisin) = (rang(l, i), rang(m, i));
                if [k, k + 1, voisin]
                    .iter()
                    .any(|&k| f64::from(self.d[k]) > PORTEE)
                {
                    continue;
                }
                let [a, b, c] = [k, k + 1, voisin].map(|k| f64::from(self.h[k]));
                let pente = hypot3(1., (b - a) / CASE, (c - a) / CASE);
                self.ny[k] = arrondi(255. / pente) as u8;
            }
        }
    }
    /// Objets posés au sol, puis arbres voisins de chaque case.
    fn encombrer(&mut self, decor: &Decor) {
        const FORMES: [&str; 7] = [
            "box", "cylinder", "bevel", "octa", "sphere", "wedge", "ring",
        ];
        let marge = 0.7 + CASE * 0.5;
        let (x1, z1) = (
            self.x0 + f64::from(self.nx) * CASE + 20.,
            self.z0 + f64::from(self.nz) * CASE + 20.,
        );
        for o in decor.obstacles {
            let connue =
                FORMES.contains(&o.forme) || o.roche || o.forme.starts_with("bitume-lieu-");
            if !connue || o.matiere == 11. || o.couvre_sol {
                continue;
            }
            let ([sx, sy, sz], [px, py, pz]) = (o.s, o.p);
            if max(sx, sz) < 0.35 {
                continue;
            }
            if px < self.x0 - 20. || pz < self.z0 - 20. || px > x1 || pz > z1 {
                continue;
            }
            let sol = decor.sol.hauteur(px, pz);
            if py - sy / 2. > sol + 2.2 || py + sy / 2. < sol + 0.15 {
                continue;
            }
            if o.forme == "box" || o.forme == "wedge" {
                let demi = [sx / 2. + marge, sz / 2. + marge];
                self.marquer([px, pz], hypot2(sx, sz) / 2. + marge, Some((demi, o.cap)));
            } else {
                self.marquer([px, pz], max(sx, sz) / 2. + marge, None);
            }
        }
        let r = (24. / CASE).ceil() as i32;
        for &[x, z] in decor.arbres {
            let (ci, cj) = self.place(x, z);
            for j in (cj - r).max(0)..=(self.nz - 1).min(cj + r) {
                let ligne = self.lignes[j as usize];
                for i in ligne.premier.max(ci - r)..=(ligne.fin - 1).min(ci + r) {
                    if (i - ci) * (i - ci) + (j - cj) * (j - cj) <= r * r {
                        let a = &mut self.arbres[rang(ligne, i)];
                        *a = a.saturating_add(1);
                    }
                }
            }
        }
    }
    /// Emprise d'un obstacle : boîte tournée, ou disque.
    fn marquer(&mut self, [cx, cz]: [f64; 2], rayon: f64, boite: Option<([f64; 2], f64)>) {
        let (i0, j0) = self.place(cx - rayon, cz - rayon);
        let (i1, j1) = self.place(cx + rayon, cz + rayon);
        let boite = boite.map(|(demi, cap)| (demi, cos(cap), sin(cap)));
        for j in j0.max(0)..=(self.nz - 1).min(j1) {
            let ligne = self.lignes[j as usize];
            for i in i0.max(0).max(ligne.premier)..=i1.min(self.nx - 1).min(ligne.fin - 1) {
                let [x, z] = self.milieu(i, j);
                let (dx, dz) = (x - cx, z - cz);
                let dehors = match boite {
                    None => dx * dx + dz * dz > rayon * rayon,
                    Some(([ex, ez], ca, sa)) => {
                        (dx * ca - dz * sa).abs() > ex || (dx * sa + dz * ca).abs() > ez
                    }
                };
                if !dehors {
                    self.interdit[rang(ligne, i)] |= OBSTACLE;
                }
            }
        }
    }
    /// Enceinte des stands et abords des tunnels.
    fn interdire(&mut self, c: &Parcours, decor: &Decor) {
        let mut zone = |debut: f64, fin: f64, rayon: f64, marque: u8| {
            let mut s = debut;
            while s <= fin {
                let i = arrondi(s / c.pas) as i64;
                let n = c.n as i64;
                let i = if c.ouvert {
                    i.clamp(0, n - 1)
                } else {
                    i.rem_euclid(n)
                } as usize;
                self.disque([c.x[i], c.z[i]], rayon, marque);
                s += 8.;
            }
        };
        let enceinte = if c.partition == "ovale-des-forges" {
            Zone {
                debut: -90.,
                fin: 180.,
            }
        } else {
            decor.enceinte.unwrap_or(Zone {
                debut: -160.,
                fin: 310.,
            })
        };
        let mut s = enceinte.debut;
        while s <= enceinte.fin {
            zone(c.depart + s, c.depart + s, R_ENCEINTE, ENCEINTE);
            s += 8.;
        }
        if let Some(t) = &c.stands {
            zone(t.debut, t.fin, max(R_ENCEINTE, t.d_fond + 10.), ENCEINTE);
        }
        for t in couverts_de(c) {
            let fin = t.debut + couverts::longueur(c.longueur, &t);
            zone(t.debut - 60., fin + 60., R_TUNNEL, TUNNEL);
        }
    }

    /// Rang de la case d'un point, dans le corridor.
    pub fn case(&self, x: f64, z: f64) -> Option<usize> {
        let (i, j) = self.place(x, z);
        let l = *self.lignes.get(usize::try_from(j).ok()?)?;
        (i >= l.premier && i < l.fin).then(|| rang(l, i))
    }
    pub(super) fn libre(&self, k: usize) -> bool {
        self.interdit[k] == 0
    }
    /// Distance à l'axe et au bord de la piste.
    pub(super) fn du_bord(&self, k: usize) -> f64 {
        f64::from(self.d[k]) - f64::from(self.bords[k])
    }
    pub(super) fn sol(&self, k: usize) -> f64 {
        f64::from(self.h[k])
    }
    pub(super) fn eau(&self, k: usize) -> f64 {
        match &self.eau_locale {
            Some(eau) if eau[k >> 5] >> (k & 31) & 1 == 1 => self.niveau_lagon,
            _ => self.eau,
        }
    }
    /// Une bête de cet habitat peut-elle se tenir sur la case ? `strict` compte aussi les arbres.
    pub(super) fn praticable(&self, h: &Habitat, k: Option<usize>, strict: bool) -> bool {
        let Some(k) = k.filter(|&k| self.libre(k)) else {
            return false;
        };
        let (d, bord) = (f64::from(self.d[k]), f64::from(self.bords[k]));
        if d < max(D_MIN, bord + GARDE_BORD + h.marge) + DEMI_CASE
            || h.bande.is_some_and(|b| d - bord > b - DEMI_CASE)
        {
            return false;
        }
        let dans = |v: f64, [a, b]: [f64; 2]| !(v < a || v > b);
        dans(f64::from(self.ny[k]) * (1. / 255.), h.ny)
            && dans(self.eau(k) - self.sol(k), h.eau)
            && (!strict || dans(f64::from(self.arbres[k]), h.arbres))
    }
}
/// Ouvrages couverts du circuit : la liste prime, le tunnel seul reste l'entrée historique.
pub(in crate::export) fn couverts_de(c: &Parcours) -> Vec<couverts::Couvert> {
    let couvert = |o: &Ouvrage| couverts::Couvert {
        genre: match o.genre {
            "tunnel" => Some(couverts::Genre::Tunnel),
            "galerie" => Some(couverts::Genre::Galerie),
            _ => None,
        },
        ouvert: None,
        debut: o.debut,
        fin: o.fin,
        mur: o.mur,
        hauteur: o.hauteur,
        id: None,
    };
    if c.couverts.is_empty() {
        c.tunnel.iter().map(couvert).collect()
    } else {
        c.couverts.iter().map(couvert).collect()
    }
}
