//! Lecture d'un circuit à une abscisse quelconque.
use super::maths::{angle, arrondi};
use super::{Colonne, Genre, Parcours};

/// État de la piste à une abscisse. Une grandeur absente du circuit vaut NaN.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Echantillon {
    pub x: f64,
    pub y: f64,
    pub z: f64,
    pub cap: f64,
    pub courbure: f64,
    pub pente: f64,
    pub devers: f64,
    pub ligne: f64,
    pub vitesse: f64,
    /// Propres aux tracés explicites.
    pub largeur_g: f64,
    pub largeur_d: f64,
    pub limite_g: f64,
    pub limite_d: f64,
}
/// Repère orthonormé de la chaussée : tangente, droite et normale.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Repere {
    pub t: [f64; 3],
    pub r: [f64; 3],
    pub n: [f64; 3],
}

fn melange(k: &Colonne, (i, j, t): (usize, usize, f64)) -> f64 {
    let debut = k.lire(i);
    debut + (k.lire(j) - debut) * t
}

impl Parcours {
    /// Abscisse ramenée sur le tour, ou bornée aux bouts d'une route ouverte.
    pub fn ramener(&self, s: f64) -> f64 {
        let l = self.longueur;
        if self.ouvert {
            return super::maths::borner(s, 0., l);
        }
        let s = s % l;
        if s < 0. { s + l } else { s }
    }
    /// Deux échantillons encadrants et la part du second. Seul un tracé explicite s'arrête à son dernier point.
    fn encadrer(&self, s: f64) -> (usize, usize, f64) {
        let f = self.ramener(s) / self.pas;
        let entier = f.floor();
        let i = entier as usize;
        if self.genre == Genre::TraceExplicite && self.ouvert {
            let i = i.min(self.n - 1);
            let j = (i + 1).min(self.n - 1);
            return (i, j, if i == j { 0. } else { f - entier });
        }
        let i = i % self.n;
        (i, (i + 1) % self.n, f - entier)
    }
    fn le_plus_proche(&self, s: f64) -> Option<usize> {
        let i = arrondi(self.ramener(s) / self.pas);
        i.is_finite().then(|| i as usize % self.n)
    }

    pub fn echantillon(&self, s: f64) -> Echantillon {
        let ou = self.encadrer(s);
        let (i, j, t) = ou;
        let lire = |k: &Colonne| melange(k, ou);
        let explicite = |k: &Colonne| {
            if self.genre == Genre::TraceExplicite {
                lire(k)
            } else {
                f64::NAN
            }
        };
        Echantillon {
            x: lire(&self.x),
            y: lire(&self.y),
            z: lire(&self.z),
            cap: self.cap[i] + angle(self.cap[j] - self.cap[i]) * t,
            courbure: lire(&self.courbure),
            pente: lire(&self.pente),
            devers: lire(&self.devers),
            ligne: lire(&self.ligne),
            vitesse: lire(&self.vitesse),
            largeur_g: explicite(&self.largeur_g),
            largeur_d: explicite(&self.largeur_d),
            limite_g: explicite(&self.limite_g),
            limite_d: explicite(&self.limite_d),
        }
    }
    /// Centre de la chaussée en plan.
    pub fn position_xz(&self, s: f64) -> [f64; 2] {
        let ou = self.encadrer(s);
        [melange(&self.x, ou), melange(&self.z, ou)]
    }
    /// Point à `d` mètres de l'axe et `h` mètres au-dessus de la chaussée.
    pub fn point(&self, s: f64, d: f64, h: f64) -> [f64; 3] {
        let m = self.maths;
        let e = self.echantillon(s);
        let (sa, ca) = (m.sin(e.cap), m.cos(e.cap));
        let (sd, cd) = (m.sin(e.devers), m.cos(e.devers));
        let n = [-sd * sa, cd, sd * ca];
        [
            e.x - sa * d + n[0] * h,
            e.y - d * m.tan(e.devers) + n[1] * h,
            e.z + ca * d + n[2] * h,
        ]
    }
    pub fn repere(&self, s: f64) -> Repere {
        let m = self.maths;
        let e = self.echantillon(s);
        let (sa, ca) = (m.sin(e.cap), m.cos(e.cap));
        let (sd, cd) = (m.sin(e.devers), m.cos(e.devers));
        let lp = m.hypot(1., e.pente);
        let t = [ca / lp, e.pente / lp, sa / lp];
        let r = [-sa * cd, -sd, ca * cd];
        let p = r[0] * t[0] + r[1] * t[1] + r[2] * t[2];
        let r = [r[0] - p * t[0], r[1] - p * t[1], r[2] - p * t[2]];
        let lr = m.hypot3(r[0], r[1], r[2]);
        let r = r.map(|v| v / lr);
        let n = [
            r[1] * t[2] - r[2] * t[1],
            r[2] * t[0] - r[0] * t[2],
            r[0] * t[1] - r[1] * t[0],
        ];
        Repere { t, r, n }
    }
    /// Demi-largeur du côté demandé, négatif à gauche.
    pub fn largeur_a(&self, s: f64, cote: f64) -> f64 {
        if self.genre != Genre::TraceExplicite {
            return self.largeur / 2.;
        }
        let k = if cote < 0. {
            &self.largeur_g
        } else {
            &self.largeur_d
        };
        melange(k, self.encadrer(s))
    }
    pub fn limite_a(&self, s: f64, cote: f64) -> f64 {
        let k = if cote < 0. {
            &self.limite_g
        } else {
            &self.limite_d
        };
        if self.genre == Genre::TraceExplicite {
            return melange(k, self.encadrer(s));
        }
        self.le_plus_proche(s).map_or(f64::NAN, |i| k.lire(i))
    }
    pub fn vibreur_a(&self, s: f64, cote: f64) -> bool {
        let bit = if cote < 0. { 1 } else { 2 };
        self.vibreur.len() == self.n
            && (self.le_plus_proche(s)).is_some_and(|i| self.vibreur[i] & bit != 0)
    }
    /// Écart signé de `s1` à `s2`, au plus court sur une boucle.
    pub fn ecart(&self, s1: f64, s2: f64) -> f64 {
        if self.ouvert {
            return s2 - s1;
        }
        let l = self.longueur;
        let d = (s2 - s1) % l;
        if d < -l / 2. {
            d + l
        } else if d >= l / 2. {
            d - l
        } else {
            d
        }
    }
    /// Place sur la grille, la première étant 0.
    pub fn abscisse_grille(&self, place: u32) -> f64 {
        if self.partition == "ovale-des-forges" {
            -10. - 10. * f64::from(place / 2) - 0.6 * f64::from(place % 2)
        } else {
            -10. - 8. * f64::from(place)
        }
    }
}
