//! Semis du sous-bois le long de l'accotement.
use super::{Bosquet, Ecologie, Forme};
use crate::circuit::{Parcours, arrondi, max, min};
use crate::couverts::{self, Couvert};
use crate::export::animaux::formes::TAU;
use crate::export::animaux::habitat::couverts_de;
use crate::export::animaux::hasard::Alea;
use crate::export::public::Pose;
use ferro::fmath::{
    hypot2,
    v8::{cos, sin, tan},
};
use std::collections::HashMap;

/// Palier dense en qualité haute.
const STATIONS: f64 = 560.;
const STATIONS_COMMUNES: f64 = 150.;
const HERBES: usize = 7;
const FOUGERES: f64 = 5.;
/// Matière des plantes, et de la litière de feuilles.
const PLANTE: f64 = 27.;
const LITIERE: f64 = 25.375;
/// Longueur de tracé d'un bosquet.
const LOT: f64 = 420.;
/// Côté des cases du plus proche point de l'axe.
const CASE: f64 = 40.;

struct Biome {
    stations: f64,
    densite: f64,
    taille: f64,
    fougere: [f64; 3],
    humus: [f64; 3],
}
const FORET: Biome = Biome {
    stations: 1.,
    densite: 1.,
    taille: 1.,
    fougere: [0.072, 0.195, 0.062],
    humus: [0.13, 0.095, 0.052],
};
const PACIFIQUE: Biome = Biome {
    stations: 0.95,
    densite: 0.95,
    taille: 1.05,
    fougere: [0.072, 0.19, 0.078],
    humus: [0.15, 0.105, 0.062],
};
#[derive(Clone, Copy, PartialEq, Eq)]
enum Famille {
    Herbes,
    Taillis,
    Fougeres,
}
struct Semis<'a> {
    c: &'a Parcours,
    ecologie: &'a Ecologie,
    graine: u32,
    /// Demi-largeur de la piste.
    w: f64,
    couverts: Vec<Couvert>,
    axe: HashMap<[i64; 2], Vec<usize>>,
    /// Fougères et litière par tranche de tracé, dans l'ordre de leur première plante, quelle qu'elle soit.
    bosquets: Vec<(i64, [Vec<Pose>; 2])>,
}
fn case(x: f64) -> i64 {
    (x / CASE).floor() as i64
}
fn melanger(h: u32) -> f64 {
    let h = (h ^ h >> 13).wrapping_mul(1_274_126_177);
    f64::from(h ^ h >> 16) / 4_294_967_296.
}
/// Produits des deux coordonnées entières.
fn croiser(x: f64, z: f64) -> u32 {
    (x as i64 as u32).wrapping_mul(374_761_393) ^ (z as i64 as u32).wrapping_mul(668_265_263)
}
impl Semis<'_> {
    fn limite(&self, i: usize, cote: f64) -> f64 {
        if cote < 0. {
            self.c.limite_g[i]
        } else {
            self.c.limite_d[i]
        }
    }
    /// Autour du départ, et sous un ouvrage.
    fn interdit(&self, i: usize) -> bool {
        let s = i as f64 * self.c.pas;
        let marge = if self.c.ouvert { 35. } else { 115. };
        self.c.ecart(0., s).abs() < marge
            || couverts::segment(self.c.longueur, &self.couverts, s, 20., None).is_some()
    }
    fn point(&self, i: usize, d: f64) -> [f64; 2] {
        let a = self.c.cap[i];
        [self.c.x[i] - sin(a) * d, self.c.z[i] + cos(a) * d]
    }
    /// Orientation, ampleur et stature d'un plant : elles ne dépendent que de sa place, au centimètre.
    fn specimen(&self, i: usize, d: f64, sel: u32) -> [f64; 3] {
        let [x, z] = self.point(i, d).map(|v| (v * 100.).floor());
        std::array::from_fn(|k| {
            let sel = self.graine.wrapping_add(sel + k as u32);
            melanger(croiser(x, z) ^ sel.wrapping_mul(2_246_822_519))
        })
    }
    fn plus_proche(&self, x: f64, z: f64) -> Option<(usize, f64)> {
        let (cx, cz) = (case(x), case(z));
        let mut mieux = None;
        let mut d2min = f64::INFINITY;
        for a in cx - 1..=cx + 1 {
            for b in cz - 1..=cz + 1 {
                for &i in self.axe.get(&[a, b]).into_iter().flatten() {
                    let (dx, dz) = (self.c.x[i] - x, self.c.z[i] - z);
                    let d2 = dx * dx + dz * dz;
                    if d2 < d2min {
                        d2min = d2;
                        mieux = Some(i);
                    }
                }
            }
        }
        mieux.map(|i| (i, d2min.sqrt()))
    }
    /// Plante si le sol, l'écologie et la route le permettent. Rend le plant et ouvre son bosquet.
    fn planter(
        &mut self,
        i: usize,
        d: f64,
        famille: Famille,
        angle: f64,
        s: [f64; 3],
        couleur: [f64; 3],
    ) -> Option<(usize, Pose)> {
        let (c, w) = (self.c, self.w);
        let abscisse = i as f64 * c.pas;
        if c.emprise_stands(abscisse, d, max(s[0], s[2]) * 0.5 + 0.5) || self.interdit(i) {
            return None;
        }
        let [x, z] = self.point(i, d);
        let e = self.ecologie.richesse(x, z);
        let (richesse, sel) = match famille {
            Famille::Herbes => (e.herbe, 6 * 911),
            Famille::Taillis => (e.boisement, 7 * 911),
            Famille::Fougeres => (e.herbe * (0.35 + 0.65 * e.boisement), 8 * 911),
        };
        let tirage = croiser((x * 31.).floor(), (z * 31.).floor()) ^ self.graine ^ sel;
        if richesse < 0.03 || melanger(tirage) > min(0.95, richesse * 1.45 + 0.18) {
            return None;
        }
        let marge = hypot2(s[0], s[2]) / 2. + 0.18;
        let (proche, distance) = self.plus_proche(x, z)?;
        if distance < w + 1.2 + marge
            || c.ecart(abscisse, proche as f64 * c.pas).abs() > 20.
            || self.interdit(proche)
        {
            return None;
        }
        let cote = if d < 0. { -1. } else { 1. };
        let limite = self.limite(i, cote);
        if d.abs() + marge > limite - 0.7 {
            return None;
        }
        // Même bande d'accotement que la nappe de la route, pied légèrement enterré.
        let ext = limite + 4.;
        let u = (d.abs() - w - 1.2) / (ext - w - 1.2);
        let bord = c.y[i] - cote * w * tan(c.devers[i]);
        let sol = bord - 0.015 + u * (0.015 - 0.02 * (ext - w - 1.2));
        let cle = (abscisse / LOT).floor() as i64;
        let connu = self.bosquets.iter().position(|b| b.0 == cle);
        let rang = connu.unwrap_or_else(|| {
            self.bosquets.push((cle, Default::default()));
            self.bosquets.len() - 1
        });
        let pose = Pose {
            p: [x, sol + s[1] / 2. - 0.025, z],
            s,
            r: [0., angle, 0.],
            couleur,
            matiere: PLANTE,
        };
        Some((rang, pose))
    }
    /// Herbes et taillis : absents de l'export, mais les premiers à ouvrir un bosquet.
    fn herbes(&mut self, biome: &Biome, stations: f64) {
        let n = self.c.n;
        let mut r = Alea(self.graine ^ 0x53a9_8b17);
        for i in pas_de(n, stations) {
            let t: [f64; 8] = std::array::from_fn(|_| r.tirer());
            let cote = if t[6] < 0.5 { -1. } else { 1. };
            if self.interdit(i) {
                continue;
            }
            let limite = self.limite(i, cote);
            let espace = limite - self.w - 4.2;
            if espace < 1.2 {
                continue;
            }
            let d = cote * (self.w + 2.5 + t[0] * min(espace - 0.3, 4.5));
            for k in 0..HERBES {
                let j = (i + k * 2) % n;
                let decalage = d + cote * k as f64 * 0.75;
                let [_, ampleur, stature] = self.specimen(j, decalage, 1001);
                let largeur = (0.95 + ampleur * 0.52) * biome.taille;
                let h = (0.40 + stature * 0.28) * biome.taille;
                let s = [largeur, h, largeur * (0.72 + stature * 0.20)];
                self.planter(j, decalage, Famille::Herbes, 0., s, [0.; 3]);
            }
            if espace <= 3. {
                continue;
            }
            for k in 0..1 + (t[1] * 2.2).floor() as u32 {
                let j = (i + k as usize * 2) % n;
                let decalage = cote * min(limite - 2.3, d.abs() + 2.2 + f64::from(k) * 1.1);
                let [_, ampleur, stature] = self.specimen(j, decalage, 1011 + k * 7);
                let largeur = (1.0 + ampleur * 0.62) * biome.taille;
                let h = (0.78 + stature * 0.45) * biome.taille;
                let s = [largeur, h, largeur * 0.85];
                self.planter(j, decalage, Famille::Taillis, 0., s, [0.; 3]);
            }
        }
    }
    fn fougeres(&mut self, biome: &Biome, stations: f64) {
        let n = self.c.n;
        let mut r = Alea(self.graine ^ 0x2c1f_9a17);
        let part = |stations: f64| max(1., arrondi(stations * 0.82 * biome.densite));
        let communes = part(max(1., arrondi(STATIONS_COMMUNES * biome.stations)));
        let densite = part(stations) / communes;
        let pas = pas_station(n, communes);
        for (station, i) in pas_de(n, communes).enumerate() {
            if self.interdit(i) {
                continue;
            }
            let t: [f64; 6] = std::array::from_fn(|_| r.tirer());
            // La densité filtre la maille commune après le tirage de la station.
            let station = station as f64;
            if ((station + 1.) * densite).ceil() == (station * densite).ceil() {
                continue;
            }
            let cote = if t[5] < 0.5 { -1. } else { 1. };
            let espace = self.limite(i, cote) - self.w - 4.2;
            if espace < 2.2 {
                continue;
            }
            let d = cote * (self.w + 3.6 + t[0] * min(espace - 0.8, 4.8));
            for k in 0..1 + (t[1] * (FOUGERES + 0.35)).floor() as usize {
                let j = (i + k + (t[3] * pas as f64 * 0.75).floor() as usize) % n;
                let vert = 0.78 + t[2 + k % 4] * 0.34;
                let decalage = d + cote * k as f64 * 0.85;
                let [orientation, ampleur, stature] = self.specimen(j, decalage, 1021);
                let largeur = (1.05 + ampleur * 0.55) * biome.taille;
                let h = (0.52 + stature * 0.26) * biome.taille;
                let s = [largeur, h, largeur * (0.86 + t[5] * 0.22)];
                let couleur = biome.fougere.map(|v| v * vert);
                let angle = orientation * TAU;
                let Some((rang, plant)) =
                    self.planter(j, decalage, Famille::Fougeres, angle, s, couleur)
                else {
                    continue;
                };
                // La fronde repose sur une couronne de terreau posée au sol.
                let [x, y, z] = plant.p;
                let couronne = Pose {
                    p: [x, y - s[1] / 2. + 0.03, z],
                    s: [s[0] * 0.8, 0.06, s[2] * 0.8],
                    couleur: biome.humus,
                    matiere: LITIERE,
                    ..plant
                };
                let [fougeres, humus] = &mut self.bosquets[rang].1;
                fougeres.push(plant);
                humus.push(couronne);
            }
        }
    }
}
fn pas_station(n: usize, stations: f64) -> usize {
    max(1., (n as f64 / stations).ceil()) as usize
}
/// Points du tracé où une station est semée.
fn pas_de(n: usize, stations: f64) -> impl Iterator<Item = usize> {
    (0..n)
        .step_by(pas_station(n, stations))
        .take(stations as usize)
}

/// Fougères et litière, par tranche de 420 m de tracé.
pub fn sous_bois(c: &Parcours, ecologie: &Ecologie) -> Vec<Bosquet> {
    let biome = match c.theme.as_str() {
        "foret" => &FORET,
        "pacifique" => &PACIFIQUE,
        _ => return Vec::new(),
    };
    let mut axe: HashMap<_, Vec<_>> = HashMap::new();
    for i in 0..c.n {
        axe.entry([case(c.x[i]), case(c.z[i])]).or_default().push(i);
    }
    let mut semis = Semis {
        c,
        ecologie,
        graine: c.graine.unwrap_or(0),
        w: c.largeur / 2.,
        couverts: couverts_de(c),
        axe,
        bosquets: Vec::new(),
    };
    let stations = max(1., arrondi(STATIONS * biome.stations));
    semis.herbes(biome, stations);
    semis.fougeres(biome, stations);
    let formes = [Forme::Fougere, Forme::Humus];
    (semis.bosquets.into_iter())
        .flat_map(|(_, plants)| formes.into_iter().zip(plants))
        .filter(|(_, plants)| !plants.is_empty())
        .map(|(forme, plants)| Bosquet { forme, plants })
        .collect()
}
