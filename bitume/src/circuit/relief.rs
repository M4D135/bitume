//! Profil en long des circuits générés, crêtes adoucies et sauts voulus.
use super::maths::{Maths, PI, arrondi, max, min};
use super::trace::Alea;
use super::{Colonne, Parcours, Zone};
use std::collections::VecDeque;

fn amplitude(theme: &str) -> f64 {
    match theme {
        "cote" => 6.,
        "montagne" => 32.,
        "islande" => 21.,
        "desert" => 26.,
        "asie" => 23.,
        "pacifique" => 20.,
        _ => 14.,
    }
}
/// Baïkal : rive basse, montée vers le promontoire, retour ouvert. Raccords quintiques, sans tirage.
fn relief_baikal(l: f64, plat: &[f64]) -> Vec<f64> {
    const POINTS: [[f64; 2]; 6] = [
        [0., 0.],
        [0.12, 0.],
        [0.30, 12.],
        [0.64, 64.],
        [0.96, 0.],
        [1., 0.],
    ];
    let mut j = 0;
    plat.iter()
        .enumerate()
        .map(|(i, plat)| {
            let s = i as f64 * super::PAS / l;
            while j < POINTS.len() - 2 && s > POINTS[j + 1][0] {
                j += 1;
            }
            let (a, b) = (POINTS[j], POINTS[j + 1]);
            let t = (s - a[0]) / (b[0] - a[0]);
            let u = t * t * t * (10. + t * (-15. + 6. * t));
            (a[1] + (b[1] - a[1]) * u) * (1. - plat)
        })
        .collect()
}
/// Hauteur et pente : trois harmoniques tirées, nulles sur la ligne droite (`plat` = 1), pente bornée à 6,8 %.
pub(super) fn relief(
    m: Maths,
    l: f64,
    theme: &str,
    r: &mut Alea,
    plat: &[f64],
) -> (Vec<f64>, Vec<f64>) {
    const PAS: f64 = super::PAS;
    let n = plat.len();
    let mut y = if theme == "baikal" {
        relief_baikal(l, plat)
    } else {
        let harmoniques: [[f64; 3]; 3] = std::array::from_fn(|_| {
            let k = 1. + (r.tirer() * 5.).floor();
            let a = 0.4 + r.tirer() * 0.6;
            [k, a, r.tirer() * 2. * PI]
        });
        let somme = harmoniques.iter().fold(0., |s, h| s + h[1]);
        plat.iter()
            .enumerate()
            .map(|(i, plat)| {
                let v = harmoniques.iter().fold(0., |v, &[k, a, phi]| {
                    v + a * m.sin(2. * PI * k * i as f64 * PAS / l + phi)
                });
                v / somme * amplitude(theme) * (1. - plat)
            })
            .collect()
    };
    let ecart = |y: &[f64], i: usize| y[(i + 1) % n] - y[(i + n - 1) % n];
    let raide = (0..n).fold(0., |p, i| max(p, ecart(&y, i).abs() / (2. * PAS)));
    if raide > 0.068 {
        let f = 0.068 / raide;
        y.iter_mut().for_each(|y| *y *= f);
    }
    let pente = (0..n).map(|i| ecart(&y, i) / (2. * PAS)).collect();
    (y, pente)
}

/// Règle des crêtes et des creux de [`Parcours::adoucir_relief`].
#[derive(Clone, Debug, PartialEq)]
pub struct Adoucissement {
    /// Allègement et compression permis à la vitesse de l'IA (g).
    pub crete: f64,
    pub creux: f64,
    /// Zones intouchées.
    pub garder: Vec<Zone>,
    /// Nombre d'examens permis, 400 par échantillon par défaut.
    pub plafond: Option<usize>,
}
impl Default for Adoucissement {
    fn default() -> Self {
        Self {
            crete: 0.4,
            creux: 0.8,
            garder: Vec::new(),
            plafond: None,
        }
    }
}
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Adouci {
    pub touches: usize,
    pub operations: usize,
    pub residu: f64,
}

/// Bosse d'un saut : creux d'appel, crête franche, réception en descente. Distances en mètres.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct ReglagesSaut {
    pub nombre: usize,
    pub pente: f64,
    pub courbure: f64,
    pub rampe: f64,
    pub creux: f64,
    pub droit_avant: f64,
    pub droit_apres: f64,
    pub rayon_min: f64,
    pub vitesse_min: f64,
    pub pente_max: f64,
    pub marge: f64,
    pub ecart: f64,
}
impl ReglagesSaut {
    pub const JEU: Self = Self {
        nombre: 1,
        pente: 0.03,
        courbure: 0.012,
        rampe: 100.,
        creux: 50.,
        droit_avant: 120.,
        droit_apres: 130.,
        rayon_min: 450.,
        vitesse_min: 58.,
        pente_max: 0.07,
        marge: 140.,
        ecart: 900.,
    };
}
impl Default for ReglagesSaut {
    fn default() -> Self {
        Self::JEU
    }
}
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Saut {
    pub debut: f64,
    pub sommet: f64,
    pub fin: f64,
    pub hauteur: f64,
    pub vitesse: f64,
}

/// Hauteur d'une impulsion de courbure en cosinus, d'aire `a` et de demi-largeur `l`, à la distance `u` du centre.
fn impulsion(m: Maths, a: f64, l: f64, u: f64) -> f64 {
    if u <= -l {
        return 0.;
    }
    if u >= l {
        return a * u;
    }
    let k = l / PI;
    a / (2. * l) * ((u + l) * (u + l) / 2. - k * k * (m.cos(u / k) + 1.))
}
/// Hauteur de la bosse à `x` mètres de sa crête.
pub fn bosse_saut(m: Maths, x: f64, r: &ReglagesSaut) -> f64 {
    let demi = 2. * r.pente / r.courbure;
    impulsion(m, r.pente, r.creux, x + r.rampe)
        + impulsion(m, -2. * r.pente, demi, x)
        + impulsion(m, r.pente, r.creux, x - r.rampe)
}

impl Parcours {
    /// Pas exact entre deux échantillons.
    fn pas_exact(&self) -> f64 {
        self.longueur / if self.ouvert { self.n - 1 } else { self.n } as f64
    }
    /// Échantillons voisins, bornés aux bouts d'une route ouverte.
    fn voisins(&self, i: usize) -> (usize, usize) {
        if self.ouvert {
            (i.saturating_sub(1), (i + 1).min(self.n - 1))
        } else {
            ((i + self.n - 1) % self.n, (i + 1) % self.n)
        }
    }
    fn refaire_pente(&mut self, i: usize, ds: f64) {
        let (a, b) = self.voisins(i);
        let pas = if self.ouvert { b - a } else { 2 } as f64;
        self.pente.ecrire(i, (self.y[b] - self.y[a]) / (pas * ds));
    }

    /// Ramène crêtes et creux à la limite que la vitesse de l'IA permet. L'excès passe aux voisins, puis s'étale.
    /// La ligne des stands, les zones à garder et les bouts d'une route ouverte ne bougent pas. `None` sans vitesse.
    pub fn adoucir_relief(&mut self, regle: &Adoucissement) -> Option<Adouci> {
        let n = self.n;
        if self.y.is_empty() || self.vitesse.is_empty() || n < 5 {
            return None;
        }
        let ferme = !self.ouvert;
        let ds = self.pas_exact();
        let ds2 = ds * ds;
        let mut fige = vec![false; n];
        let mut figer = |debut: f64, fin: f64| {
            if fin < debut {
                return;
            }
            let mut s = debut;
            while s <= fin + 1e-9 {
                let i = arrondi(s / ds) as i64;
                if ferme {
                    fige[i.rem_euclid(n as i64) as usize] = true;
                } else if let Some(f) = usize::try_from(i).ok().and_then(|i| fige.get_mut(i)) {
                    *f = true;
                }
                s += ds;
            }
        };
        for z in &regle.garder {
            figer(z.debut, z.fin);
        }
        if let Some(v) = &self.stands
            && v.debut.is_finite()
        {
            figer(v.debut - 20., v.fin + 20.);
        }
        if !ferme {
            fige[0] = true;
            fige[n - 1] = true;
        }
        let (crete, creux): (Vec<f64>, Vec<f64>) = (self.vitesse.iter())
            .map(|&v| {
                let v = max(15., v);
                let v2 = v * v;
                (-regle.crete * 9.81 / v2, regle.creux * 9.81 / v2)
            })
            .unzip();
        let kv = |y: &Colonne, i: usize| {
            let (a, b) = if i == 0 {
                (n - 1, 1)
            } else {
                (i - 1, if i == n - 1 { 0 } else { i + 1 })
            };
            (y[a] - 2. * y[i] + y[b]) / ds2
        };
        // Chaque échantillon corrigé renvoie ses deux voisins à l'examen. L'ordre de la file fait le relief.
        let mut modifie = vec![false; n];
        let mut file: VecDeque<usize> = (0..n).filter(|&i| !fige[i]).collect();
        let mut dans_file: Vec<bool> = fige.iter().map(|f| !f).collect();
        let (mut touches, mut operations) = (0, 0);
        let plafond = regle.plafond.unwrap_or(400 * n);
        while operations < plafond
            && let Some(i) = file.pop_front()
        {
            dans_file[i] = false;
            operations += 1;
            let k = kv(&self.y, i);
            let exces = if k < crete[i] {
                k - crete[i]
            } else if k > creux[i] {
                k - creux[i]
            } else {
                continue;
            };
            let y = self.y[i] + exces * ds2 / 2.;
            self.y.ecrire(i, y);
            modifie[i] = true;
            touches += 1;
            if exces.abs() > 1e-7 {
                for v in [(i + n - 1) % n, (i + 1) % n] {
                    if !fige[v] && !dans_file[v] {
                        dans_file[v] = true;
                        file.push_back(v);
                    }
                }
            }
        }
        let pire = (0..n).filter(|&i| !fige[i]).fold(0., |p, i| {
            let k = kv(&self.y, i);
            max(max(p, crete[i] - k), k - creux[i])
        });
        // Ailleurs, la pente du constructeur reste au bit près.
        let pentes = if self.pente.is_empty() { 0 } else { n };
        for i in 0..pentes {
            let (a, b) = self.voisins(i);
            if modifie[a] || modifie[i] || modifie[b] {
                self.refaire_pente(i, ds);
            }
        }
        Some(Adouci {
            touches,
            operations,
            residu: max(0., pire),
        })
    }
    /// Adoucissement du catalogue : seul le croisement du Grand Huit garde son tremplin.
    pub fn adoucir_catalogue(&mut self) {
        let garder = self.croisement.map(|c| Zone {
            debut: c.haut - 63.,
            fin: c.haut + 63.,
        });
        self.relief_adouci = self.adoucir_relief(&Adoucissement {
            garder: garder.into_iter().collect(),
            ..Default::default()
        });
    }

    /// Pose des bosses sur les droites les plus rapides, loin des stands, des ouvrages et des bords dangereux. Le
    /// dévers s'efface de l'appel à la réception. À appeler après [`Parcours::adoucir_relief`].
    pub fn poser_sauts(&mut self, r: &ReglagesSaut) {
        let n = self.n;
        let presentes = [&self.y, &self.vitesse, &self.courbure];
        if r.nombre == 0 || presentes.iter().any(|c| c.is_empty()) || n < 5 {
            return;
        }
        let (ferme, l) = (!self.ouvert, self.longueur);
        let ds = self.pas_exact();
        let emprise = r.rampe + r.creux;
        // Hors d'une route ouverte, l'indice sort des colonnes et la lecture rend NaN.
        let idx = |j: i64| {
            if ferme {
                j.rem_euclid(n as i64) as usize
            } else {
                usize::try_from(j).unwrap_or(usize::MAX)
            }
        };
        let mut interdit = vec![false; n];
        let mut marquer = |debut: f64, fin: f64| {
            let mut j0 = ((debut - r.marge) / ds).floor() as i64;
            let mut j1 = ((fin + r.marge) / ds).ceil() as i64;
            if ferme {
                j1 = j1.min(j0 + n as i64 - 1);
            } else {
                j0 = j0.max(0);
                j1 = j1.min(n as i64 - 1);
            }
            for j in j0..=j1 {
                interdit[idx(j)] = true;
            }
        };
        if ferme {
            let z = self.ligne_droite.unwrap_or(Zone {
                debut: -150.,
                fin: 150.,
            });
            marquer(z.debut, z.fin);
        } else {
            marquer(0., 400. - r.marge);
            let arrivee = if self.arrivee.is_finite() {
                self.arrivee
            } else {
                l
            };
            marquer(arrivee - 300. + r.marge, l);
        }
        let ouvrages = (self.tunnel.iter())
            .chain(&self.couverts)
            .chain(&self.ponts)
            .chain(&self.bords)
            .map(|o| (o.debut, o.fin));
        for (debut, fin) in (self.stands.iter().map(|v| (v.debut, v.fin)))
            .chain(ouvrages)
            .filter(|(a, b)| a.is_finite() && b.is_finite())
            .chain(self.sauts.iter().map(|z| (z.debut, z.fin)))
        {
            marquer(debut, fin);
        }
        let rang = |m: f64| (m / ds).ceil() as i64;
        let autour = rang(emprise);
        let (avant, apres, appel) = (rang(r.droit_avant), rang(r.droit_apres), rang(60.));
        let possible = |&i: &i64| {
            let v = |j: i64| self.vitesse.lire(idx(j));
            (i - autour..=i + autour).all(|j| {
                let k = idx(j);
                let pente = if self.pente.is_empty() {
                    0.
                } else {
                    self.pente.lire(k).abs()
                };
                interdit.get(k) == Some(&false) && pente <= r.pente_max
            }) && (i - avant..=i + apres)
                .all(|j| self.courbure.lire(idx(j)).abs() < 1. / r.rayon_min)
                && (i - appel..=i + apres).all(|j| v(j) >= r.vitesse_min)
                && v(i + apres) >= v(i) - 1.
        };
        let bouts = if ferme {
            0..n as i64
        } else {
            autour..n as i64 - autour
        };
        let mut candidats: Vec<i64> = bouts.filter(possible).collect();
        // Le tri est stable : à vitesse égale, le premier rencontré.
        candidats.sort_by(|&a, &b| self.vitesse[b as usize].total_cmp(&self.vitesse[a as usize]));
        let distance = |a: i64, b: i64| {
            let d = (a - b).abs() as f64 * ds;
            if ferme { min(d, l - d) } else { d }
        };
        let mut choisis: Vec<i64> = Vec::new();
        for i in candidats {
            if choisis.len() >= r.nombre {
                break;
            }
            let poses = self.sauts.iter().map(|z| arrondi(z.sommet / ds) as i64);
            if (choisis.iter().copied().chain(poses)).all(|j| distance(i, j) >= r.ecart) {
                choisis.push(i);
            }
        }
        choisis.sort_unstable();
        // Dévers nul de 40 m avant la crête à 110 m après, fondu sur 40 m.
        let fondu = |x: f64| {
            let e = if x < 0. { -40. - x } else { x - 110. };
            let t = if e <= 0. { 0. } else { min(1., e / 40.) };
            t * t * (3. - 2. * t)
        };
        for i in choisis {
            for j in i - autour..=i + autour {
                let (k, x) = (idx(j), (j - i) as f64 * ds);
                let y = self.y[k] + bosse_saut(self.maths, x, r);
                self.y.ecrire(k, y);
                if !self.devers.is_empty() {
                    let d = self.devers[k] * fondu(x);
                    self.devers.ecrire(k, d);
                }
            }
            if !self.pente.is_empty() {
                for j in i - autour - 1..=i + autour + 1 {
                    let k = idx(j);
                    if k < n {
                        self.refaire_pente(k, ds);
                    }
                }
            }
            let sommet = i as f64 * ds;
            self.sauts.push(Saut {
                debut: sommet - emprise,
                sommet,
                fin: sommet + emprise,
                hauteur: bosse_saut(self.maths, 0., r),
                vitesse: self.vitesse[i as usize],
            });
        }
        self.sauts.sort_by(|a, b| a.sommet.total_cmp(&b.sommet));
    }
}
