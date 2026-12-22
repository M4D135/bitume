//! Passages couverts multiples : tunnels, galeries ouvertes et abris à leur vraie altitude, traduits de
//! `src/couverts.js`.
//!
//! Le circuit arrive en colonnes ([`Trace`]). Les caches que l'original attache au circuit deviennent un objet
//! explicite, [`Couverts`], à refaire quand le tracé ou un ouvrage change.
mod galerie;
pub(crate) mod math;

pub use galerie::{Boite, Galerie, Lot, Solide, construire_galerie};
use math::{borner, max, min, ou_zero, ramener, tan};
use std::{collections::HashSet, f64::consts::PI, fmt};

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Genre {
    Tunnel,
    Galerie,
}
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Cote {
    Gauche,
    Droite,
}
/// Un ouvrage. `debut` peut dépasser `fin` : il traverse alors la ligne de départ. Une cote absente vaut NaN.
#[derive(Clone, Debug, PartialEq)]
pub struct Couvert {
    /// `None` pour un type que le jeu ne connaît pas ; un type absent vaut tunnel.
    pub genre: Option<Genre>,
    pub ouvert: Option<Cote>,
    pub debut: f64,
    pub fin: f64,
    /// Demi-largeur intérieure et hauteur libre.
    pub mur: f64,
    pub hauteur: f64,
    pub id: Option<String>,
}
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Politique {
    pub abri: bool,
    pub interieur: bool,
    pub exposition: f64,
    pub echo: bool,
    pub toit: bool,
}
const TUNNEL: Politique = Politique {
    abri: true,
    interieur: true,
    exposition: 1.32,
    echo: true,
    toit: true,
};
const GALERIE: Politique = Politique {
    abri: true,
    interieur: false,
    exposition: 1.,
    echo: false,
    toit: true,
};
const DEHORS: Politique = Politique {
    abri: false,
    interieur: false,
    exposition: 1.,
    echo: false,
    toit: false,
};
impl Couvert {
    pub fn politique(&self) -> Politique {
        match self.genre {
            Some(Genre::Tunnel) => TUNNEL,
            Some(Genre::Galerie) => GALERIE,
            None => DEHORS,
        }
    }
}

/// La liste `couverts` d'un circuit prime, même vide ; `tunnel` reste l'entrée historique.
pub fn liste<'a>(couverts: Option<&'a [Couvert]>, tunnel: Option<&'a Couvert>) -> &'a [Couvert] {
    couverts.unwrap_or_else(|| tunnel.map_or(&[], std::slice::from_ref))
}
/// Longueur d'un ouvrage sur un tour de `tour` mètres, nulle si l'un des deux est invalide.
pub fn longueur(tour: f64, t: &Couvert) -> f64 {
    if !tour.is_finite() || tour <= 0. || !t.debut.is_finite() || !t.fin.is_finite() {
        return 0.;
    }
    let d = t.fin - t.debut;
    if d > 0. {
        d
    } else if d < 0. {
        ramener(d, tour)
    } else {
        0.
    }
}
fn inclut(tour: f64, t: &Couvert, s: f64, marge: f64) -> bool {
    if t.genre.is_none() || !s.is_finite() || !marge.is_finite() {
        return false;
    }
    let l = longueur(tour, t);
    let n = l + 2. * marge;
    if l <= 0. || l >= tour || n <= 0. {
        return false;
    }
    if n > tour {
        return true;
    }
    // Portails ouverts : leurs abscisses exactes sont dehors.
    let d = ramener(s - t.debut + marge, tour);
    d > 0. && d < n
}
/// Rang du premier ouvrage qui couvre `s`, élargi de `marge` mètres de part et d'autre.
pub fn segment(
    tour: f64,
    liste: &[Couvert],
    s: f64,
    marge: f64,
    genre: Option<Genre>,
) -> Option<usize> {
    liste
        .iter()
        .position(|t| (genre.is_none() || t.genre == genre) && inclut(tour, t, s, marge))
}
pub fn dans_tunnel(tour: f64, liste: &[Couvert], s: f64, marge: f64) -> bool {
    segment(tour, liste, s, marge, Some(Genre::Tunnel)).is_some()
}
/// Valeurs par défaut de [`sortie`].
pub const MARGE_SORTIE: f64 = 25.;
pub const DEGAGEMENT: f64 = 5.;
/// Première abscisse dégagée à partir de `s`. `None` : aucun poste ne respecte la marge, il faut une autre vue.
pub fn sortie(tour: f64, liste: &[Couvert], s: f64, marge: f64, degagement: f64) -> Option<f64> {
    if !tour.is_finite()
        || tour <= 0.
        || !s.is_finite()
        || !marge.is_finite()
        || marge < 0.
        || !degagement.is_finite()
        || degagement <= 0.
    {
        return None;
    }
    let mut q = ramener(s, tour);
    for _ in 0..=liste.len() {
        let Some(i) = segment(tour, liste, q, marge, None) else {
            return Some(q);
        };
        let t = &liste[i];
        q = ramener(t.debut + longueur(tour, t) + marge + degagement, tour);
    }
    None
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Erreur {
    Longueur,
    Genre,
    Intervalle,
    Dimensions,
    Cote,
    Identifiant,
    Axe,
    Galerie,
}
impl fmt::Display for Erreur {
    fn fmt(&self, f: &mut fmt::Formatter) -> fmt::Result {
        f.write_str("Couverts : ")?;
        f.write_str(match self {
            Self::Longueur => "longueur de circuit invalide",
            Self::Genre => "type tunnel ou galerie attendu",
            Self::Intervalle => "intervalle vide ou tour entier",
            Self::Dimensions => "dimensions invalides",
            Self::Cote => "côté ouvert G ou D attendu",
            Self::Identifiant => "identifiant vide ou dupliqué",
            Self::Axe => "axe non fini",
            Self::Galerie => "une galerie est requise",
        })
    }
}
impl std::error::Error for Erreur {}

pub fn valider(tour: f64, liste: &[Couvert]) -> Result<(), Erreur> {
    if !tour.is_finite() || tour <= 0. {
        return Err(Erreur::Longueur);
    }
    let positif = |x: f64| x.is_finite() && x > 0.;
    let mut ids = HashSet::new();
    for t in liste {
        if t.genre.is_none() {
            return Err(Erreur::Genre);
        }
        let l = longueur(tour, t);
        if !(l > 0. && l < tour) {
            return Err(Erreur::Intervalle);
        }
        if !positif(t.mur) || !positif(t.hauteur) {
            return Err(Erreur::Dimensions);
        }
        if t.genre == Some(Genre::Galerie) && t.ouvert.is_none() {
            return Err(Erreur::Cote);
        }
        if let Some(id) = &t.id
            && (id.is_empty() || !ids.insert(id))
        {
            return Err(Erreur::Identifiant);
        }
    }
    Ok(())
}

/// Le tracé, en colonnes. Une valeur hors d'une colonne se lit NaN, comme `undefined` dans le calcul d'origine.
#[derive(Clone, Copy, Debug)]
pub struct Trace<'a> {
    pub n: usize,
    pub pas: f64,
    pub longueur: f64,
    pub ouvert: bool,
    /// Circuit de type `trace-explicite`, qui a son propre lecteur.
    pub explicite: bool,
    pub x: &'a [f64],
    pub y: &'a [f64],
    pub z: &'a [f64],
    pub cap: &'a [f64],
    pub devers: &'a [f64],
}
#[derive(Clone, Copy, Debug)]
pub(crate) struct Station {
    x: f64,
    y: f64,
    z: f64,
    cap: f64,
    devers: f64,
}
fn angle(a: f64) -> f64 {
    let a = (a + PI) % (2. * PI);
    (if a < 0. { a + 2. * PI } else { a }) - PI
}
impl Trace<'_> {
    fn ramener(&self, s: f64) -> f64 {
        if self.ouvert {
            return if s < 0. {
                0.
            } else if s > self.longueur {
                self.longueur
            } else {
                s
            };
        }
        let s = s % self.longueur;
        if s < 0. { s + self.longueur } else { s }
    }
    pub(crate) fn echantillon(&self, s: f64) -> Station {
        let n = self.n as f64;
        let f = self.ramener(s) / self.pas;
        let entier = f.floor();
        let (i, j, t) = if self.explicite {
            let i = if self.ouvert {
                min(entier, n - 1.)
            } else {
                entier % n
            };
            let j = if i + 1. < n {
                i + 1.
            } else if self.ouvert {
                i
            } else {
                0.
            };
            (i, j, if i == j { 0. } else { f - entier })
        } else {
            let i = entier % n;
            (i, (i + 1.) % n, f - entier)
        };
        let lire = |v: &[f64], i: f64| {
            if i >= 0. {
                v.get(i as usize).copied().unwrap_or(f64::NAN)
            } else {
                f64::NAN
            }
        };
        let meler = |v: &[f64]| {
            let a = lire(v, i);
            a + (lire(v, j) - a) * t
        };
        let cap = lire(self.cap, i);
        Station {
            x: meler(self.x),
            y: meler(self.y),
            z: meler(self.z),
            cap: cap + angle(lire(self.cap, j) - cap) * t,
            devers: meler(self.devers),
        }
    }
}

/// Rectangle en plan d'une partie de l'axe, sommets `debut` à `fin` compris, élargi de la demi-largeur du couvert.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Emprise {
    pub debut: usize,
    pub fin: usize,
    pub x0: f64,
    pub x1: f64,
    pub z0: f64,
    pub z1: f64,
}
impl Emprise {
    fn nouvelle(axe: &[[f64; 5]], debut: usize, fin: usize, marge: f64) -> Self {
        let (mut x0, mut z0) = (f64::INFINITY, f64::INFINITY);
        let (mut x1, mut z1) = (-f64::INFINITY, -f64::INFINITY);
        for &[x, _, z, ..] in &axe[debut..=fin] {
            x0 = min(x0, x);
            x1 = max(x1, x);
            z0 = min(z0, z);
            z1 = max(z1, z);
        }
        Self {
            debut,
            fin,
            x0: x0 - marge,
            x1: x1 + marge,
            z0: z0 - marge,
            z1: z1 + marge,
        }
    }
    fn exclut(&self, x: f64, z: f64) -> bool {
        x < self.x0 || x > self.x1 || z < self.z0 || z > self.z1
    }
}
/// Segments d'axe par tranche.
const TRANCHE: usize = 16;
#[derive(Clone, Debug)]
pub struct Bloc {
    /// Sommets de la polyligne échantillonnée : x, y, z, abscisse, dévers.
    pub axe: Vec<[f64; 5]>,
    pub tranches: Vec<Emprise>,
    pub emprise: Emprise,
}
/// Ouvrages d'un circuit préparés pour la lecture de points du monde.
#[derive(Clone, Debug)]
pub struct Couverts {
    longueur: f64,
    liste: Vec<Couvert>,
    blocs: Vec<Bloc>,
}
/// Lecture d'un point abrité. `couvert` est le rang de l'ouvrage dans la liste.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Abri {
    pub couvert: usize,
    pub genre: Genre,
    pub s: f64,
    pub d: f64,
    pub sol: f64,
    pub hauteur: f64,
    pub interieur: bool,
    pub echo: bool,
    pub exposition: f64,
    pub ouvert: Option<Cote>,
}
impl Couverts {
    pub fn preparer(c: &Trace, liste: &[Couvert]) -> Result<Self, Erreur> {
        valider(c.longueur, liste)?;
        let pas = min(
            4.,
            if c.pas.is_finite() && c.pas > 0. {
                c.pas
            } else {
                2.
            },
        );
        let mut blocs = Vec::with_capacity(liste.len());
        for t in liste {
            let fin = t.debut + longueur(c.longueur, t);
            let mut axe = Vec::new();
            let mut s = t.debut;
            loop {
                let e = c.echantillon(s);
                if ![e.x, e.y, e.z, e.devers].iter().all(|v| v.is_finite()) {
                    return Err(Erreur::Axe);
                }
                axe.push([e.x, e.y, e.z, s, ou_zero(e.devers)]);
                if s == fin {
                    break;
                }
                s = min(fin, (((s + 1e-8) / pas).floor() + 1.) * pas);
            }
            let dernier = axe.len() - 1;
            let tranches = (0..dernier)
                .step_by(TRANCHE)
                .map(|k| Emprise::nouvelle(&axe, k, dernier.min(k + TRANCHE), t.mur))
                .collect();
            let emprise = Emprise::nouvelle(&axe, 0, dernier, t.mur);
            blocs.push(Bloc {
                axe,
                tranches,
                emprise,
            });
        }
        Ok(Self {
            longueur: c.longueur,
            liste: liste.to_vec(),
            blocs,
        })
    }
    pub fn liste(&self) -> &[Couvert] {
        &self.liste
    }
    pub fn blocs(&self) -> &[Bloc] {
        &self.blocs
    }
    /// Point du monde, pas abscisse de la voiture : deux routes superposées ne partagent jamais leur abri.
    pub fn position(&self, [px, py, pz]: [f64; 3]) -> Option<Abri> {
        if !px.is_finite() || !py.is_finite() || !pz.is_finite() {
            return None;
        }
        let mut lecture = None;
        let mut meilleur = f64::INFINITY;
        for (rang, (t, bloc)) in self.liste.iter().zip(&self.blocs).enumerate() {
            let Some(genre) = t.genre else { continue };
            if bloc.emprise.exclut(px, pz) {
                continue;
            }
            let mut proche = f64::INFINITY;
            let (mut abscisse, mut decalage, mut hauteur, mut sol) = (f64::NAN, 0., 0., 0.);
            for tranche in &bloc.tranches {
                if tranche.exclut(px, pz) {
                    continue;
                }
                for bout in bloc.axe[tranche.debut..=tranche.fin].windows(2) {
                    let ([xa, ya, za, sa, da], [xb, yb, zb, sb, db]) = (bout[0], bout[1]);
                    let (dx, dz) = (xb - xa, zb - za);
                    let l2 = dx * dx + dz * dz;
                    if l2 < 1e-12 {
                        continue;
                    }
                    let (vx, vz) = (px - xa, pz - za);
                    let u = borner((vx * dx + vz * dz) / l2, 0., 1.);
                    let (qx, qz) = (vx - dx * u, vz - dz * u);
                    let d2 = qx * qx + qz * qz;
                    if d2 > t.mur * t.mur || d2 >= proche {
                        continue;
                    }
                    let d = (vz * dx - vx * dz) / l2.sqrt();
                    let devers = da + (db - da) * u;
                    let y = ya + (yb - ya) * u - d * tan(devers);
                    proche = d2;
                    abscisse = sa + (sb - sa) * u;
                    decalage = d;
                    hauteur = py - y;
                    sol = y;
                }
            }
            if proche == f64::INFINITY
                || hauteur < -0.12
                || hauteur >= t.hauteur
                || proche >= meilleur
            {
                continue;
            }
            // La projection bornée sur un portail placerait un point extérieur sous la voûte.
            let s = ramener(abscisse, self.longueur);
            if !inclut(self.longueur, t, s, 0.) {
                continue;
            }
            meilleur = proche;
            let politique = t.politique();
            let mut exposition = 1.;
            if politique.interieur {
                let profondeur = min(
                    ramener(s - t.debut, self.longueur),
                    ramener(t.fin - s, self.longueur),
                );
                let u = min(1., profondeur / 30.);
                exposition += (politique.exposition - 1.) * u * u * (3. - 2. * u);
            }
            lecture = Some(Abri {
                couvert: rang,
                genre,
                s,
                d: decalage,
                sol,
                hauteur,
                interieur: politique.interieur,
                echo: politique.echo,
                exposition,
                ouvert: t.ouvert,
            });
        }
        lecture
    }
    pub fn abri(&self, p: [f64; 3]) -> bool {
        self.position(p).is_some()
    }
    pub fn interieur(&self, p: [f64; 3]) -> bool {
        self.position(p).is_some_and(|a| a.interieur)
    }
}

#[cfg(test)]
mod tests;
