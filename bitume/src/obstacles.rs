//! Obstacles de la course : index des solides fixes issus du décor dessiné.
//! Traduction de src/obstacles.js. Grille de 16 m, caisses orientées, cylindres et prismes.
//! `avant` et `pas` ne sont pas traduits : le client natif confie les contacts à PhysX.
use crate::solides::moteur::{Moteur, max, min};
use std::collections::HashMap;
use std::f64::consts::PI;

const CELLULE: f64 = 16.;
const ENTIER_SUR: f64 = 9_007_199_254_740_991.;
type Vecteur = [f64; 3];

/// Descripteur rendu par le décor.
#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Source {
    Boite {
        x: f64,
        z: f64,
        ymin: f64,
        ymax: f64,
        angle: f64,
        hx: f64,
        hz: f64,
    },
    Cercle {
        x: f64,
        z: f64,
        ymin: f64,
        ymax: f64,
        r: f64,
    },
    Prisme {
        p: Vecteur,
        s: Vecteur,
        r: Vecteur,
        cotes: u32,
    },
}
/// Obstacle du décor ; `genre` est un rang dans la table de textes de l'appelant.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Descripteur {
    pub genre: u32,
    pub source: Source,
}

/// Cylindre FERRO de 16 côtés, sommets centrés, axes de faces et directions d'arêtes.
#[derive(Clone, Debug, PartialEq)]
pub struct Prisme {
    pub min: Vecteur,
    pub max: Vecteur,
    pub sommets: [Vecteur; 32],
    pub axes: [Vecteur; 34],
    pub aretes: [Vecteur; 17],
}
#[derive(Clone, Debug, PartialEq)]
pub struct Objet {
    pub genre: u32,
    pub source: Source,
    pub ymin: f64,
    pub ymax: f64,
    pub prisme: Option<Box<Prisme>>,
}

#[derive(Clone, Debug, PartialEq)]
pub struct Cellule {
    pub x: i64,
    pub z: i64,
    pub ids: Vec<u32>,
}
/// Les cellules gardent l'ordre d'insertion de la Map d'origine.
#[derive(Clone, Debug, Default)]
pub struct Index {
    pub objets: Vec<Objet>,
    /// [xmin, xmax, zmin, zmax] de chaque solide.
    pub boites: Vec<[f64; 4]>,
    pub cellules: Vec<Cellule>,
    rangs: HashMap<(i64, i64), u32>,
    /// Étendue de la grille : [xmin, xmax, zmin, zmax], en cellules.
    etendue: Option<[i64; 4]>,
}

fn finis(v: &[f64]) -> bool {
    v.iter().all(|v| v.is_finite())
}

/// Même rotation Rz·Ry·Rx que les instances FERRO.
fn prisme(p: Vecteur, s: Vecteur, r: Vecteur, cotes: u32, m: Moteur) -> Option<Prisme> {
    if !finis(&p) || !finis(&s) || !finis(&r) || s.iter().any(|&v| v <= 0.) || cotes != 16 {
        return None;
    }
    let ([cx, cy, cz], [sx, sy, sz]) = (r.map(|a| m.cos(a)), r.map(|a| m.sin(a)));
    let tourner = |x: f64, y: f64, z: f64| {
        let (y1, z1) = (cx * y - sx * z, sx * y + cx * z);
        let (x2, z2) = (cy * x + sy * z1, -sy * x + cy * z1);
        [cz * x2 - sz * y1, sz * x2 + cz * y1, z2]
    };
    let [dx, dy, dz] = s;
    let haut = tourner(0., 1., 0.);
    let mut o = Prisme {
        min: [f64::INFINITY; 3],
        max: [f64::NEG_INFINITY; 3],
        sommets: [[0.; 3]; 32],
        axes: [haut; 34],
        aretes: [haut; 17],
    };
    for i in 0..16 {
        let (a, b) = (i as f64 * PI / 8., (i + 1) as f64 * PI / 8.);
        let milieu = (a + b) / 2.;
        let arete = tourner((m.cos(b) - m.cos(a)) * dx, 0., (m.sin(b) - m.sin(a)) * dz);
        o.aretes[1 + i] = arete;
        o.axes[1 + 2 * i] = tourner(m.cos(milieu) / dx, 0., m.sin(milieu) / dz);
        // Arête du prisme croisée avec la verticale de la voiture.
        o.axes[2 + 2 * i] = [-arete[2], 0., arete[0]];
        for (k, signe) in [-1., 1.].into_iter().enumerate() {
            let v = tourner(m.cos(a) * dx / 2., signe * dy / 2., m.sin(a) * dz / 2.);
            o.sommets[2 * i + k] = v;
            for (j, v) in v.into_iter().enumerate() {
                o.min[j] = min(o.min[j], v);
                o.max[j] = max(o.max[j], v);
            }
        }
    }
    o.axes[33] = [-haut[2], 0., haut[0]];
    if !o.axes.iter().chain(&o.aretes).all(|v| finis(v)) {
        return None;
    }
    for (j, centre) in p.into_iter().enumerate() {
        o.min[j] += centre;
        o.max[j] += centre;
    }
    Some(o)
}

impl Objet {
    /// L'objet et son emprise [xmin, xmax, zmin, zmax], ou rien si le descripteur est refusé.
    fn creer(d: &Descripteur, m: Moteur) -> Option<(Self, [f64; 4])> {
        let emprise = |x: f64, z: f64, rx: f64, rz: f64| [x - rx, x + rx, z - rz, z + rz];
        let (ymin, ymax, bornes, prisme) = match d.source {
            Source::Prisme { p, s, r, cotes } => {
                let o = prisme(p, s, r, cotes, m)?;
                let bornes = [o.min[0], o.max[0], o.min[2], o.max[2]];
                (o.min[1], o.max[1], bornes, Some(Box::new(o)))
            }
            Source::Boite {
                x,
                z,
                ymin,
                ymax,
                angle,
                hx,
                hz,
            } => {
                if !finis(&[x, z, ymin, ymax, angle, hx, hz]) || hx <= 0. || hz <= 0. {
                    return None;
                }
                let (ca, sa) = (m.cos(angle).abs(), m.sin(angle).abs());
                let bornes = emprise(x, z, ca * hx + sa * hz, sa * hx + ca * hz);
                (ymin, ymax, bornes, None)
            }
            Source::Cercle {
                x,
                z,
                ymin,
                ymax,
                r,
            } => {
                if !finis(&[x, z, ymin, ymax, r]) || r <= 0. {
                    return None;
                }
                (ymin, ymax, emprise(x, z, r, r), None)
            }
        };
        if !finis(&bornes) || !finis(&[ymin, ymax]) || (prisme.is_none() && ymax <= ymin) {
            return None;
        }
        let objet = Self {
            genre: d.genre,
            source: d.source,
            ymin,
            ymax,
            prisme,
        };
        Some((objet, bornes))
    }
}

impl Index {
    pub fn creer(liste: &[Descripteur], m: Moteur) -> Self {
        let mut index = Self::default();
        for d in liste {
            let Some((objet, bornes)) = Objet::creer(d, m) else {
                continue;
            };
            let cases = bornes.map(|v| (v / CELLULE).floor());
            let [x0, x1, z0, z1] = cases;
            // Descripteur hors échelle, jamais une boucle géante.
            if cases.iter().any(|v| v.abs() > ENTIER_SUR) || (x1 - x0 + 1.) * (z1 - z0 + 1.) > 4096.
            {
                continue;
            }
            let [x0, x1, z0, z1] = cases.map(|v| v as i64);
            let id = index.objets.len() as u32;
            index.objets.push(objet);
            index.boites.push(bornes);
            for x in x0..=x1 {
                for z in z0..=z1 {
                    let rang = *index.rangs.entry((x, z)).or_insert_with(|| {
                        index.cellules.push(Cellule {
                            x,
                            z,
                            ids: Vec::new(),
                        });
                        index.cellules.len() as u32 - 1
                    });
                    index.cellules[rang as usize].ids.push(id);
                }
            }
            let e = index.etendue.get_or_insert([x0, x1, z0, z1]);
            *e = [e[0].min(x0), e[1].max(x1), e[2].min(z0), e[3].max(z1)];
        }
        index
    }

    /// Solides de la cellule (x, z), par rang croissant.
    pub fn cellule(&self, x: i64, z: i64) -> &[u32] {
        match self.rangs.get(&(x, z)) {
            Some(&k) => &self.cellules[k as usize].ids,
            None => &[],
        }
    }

    /// Sommet des boîtes englobantes à portée d'un appareil ; -∞ s'il n'y en a aucune.
    pub fn sommet_proche(&self, x: f64, z: f64, rayon: f64) -> f64 {
        let mut sommet = f64::NEG_INFINITY;
        let Some(e) = self.etendue else {
            return sommet;
        };
        // L'original parcourt aussi les cellules vides : hors de l'étendue, il n'y a rien.
        let bornes = |c: f64, debut: i64, fin: i64| {
            let (a, b) = (
                ((c - rayon) / CELLULE).floor(),
                ((c + rayon) / CELLULE).floor(),
            );
            if a <= b {
                (a as i64).max(debut)..=(b as i64).min(fin)
            } else {
                #[allow(clippy::reversed_empty_ranges)]
                (1..=0)
            }
        };
        for cx in bornes(x, e[0], e[1]) {
            for cz in bornes(z, e[2], e[3]) {
                for &id in self.cellule(cx, cz) {
                    let haut = self.objets[id as usize].ymax;
                    if haut <= sommet {
                        continue;
                    }
                    let b = self.boites[id as usize];
                    let dx = max(max(0., b[0] - x), x - b[1]);
                    let dz = max(max(0., b[2] - z), z - b[3]);
                    if dx * dx + dz * dz <= rayon * rayon {
                        sommet = haut;
                    }
                }
            }
        }
        sommet
    }
}

/// Caisse d'une voiture, horizontale et orientée.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Caisse {
    pub x: f64,
    pub z: f64,
    pub angle: f64,
    pub hx: f64,
    pub hz: f64,
    pub ymin: f64,
    pub ymax: f64,
}
/// Normale de l'obstacle vers la voiture, et profondeur.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Contact {
    pub nx: f64,
    pub nz: f64,
    pub profondeur: f64,
}

/// Recherche de l'axe séparateur entre la caisse et un prisme.
struct Separation<'a> {
    a: &'a Caisse,
    o: &'a Prisme,
    ca: f64,
    sa: f64,
    demi: f64,
    ecart: Vecteur,
    contact: Contact,
    m: Moteur,
}
impl Separation<'_> {
    /// Faux si l'axe sépare les deux solides.
    fn axe(&mut self, x: f64, y: f64, z: f64) -> bool {
        // Arêtes parallèles.
        if x * x + y * y + z * z < 1e-24 {
            return true;
        }
        let (a, ca, sa) = (self.a, self.ca, self.sa);
        let ra =
            a.hx * (ca * x + sa * z).abs() + a.hz * (-sa * x + ca * z).abs() + self.demi * y.abs();
        let rb = self
            .o
            .sommets
            .iter()
            .fold(0., |r, v| max(r, (v[0] * x + v[1] * y + v[2] * z).abs()));
        let q = self.ecart[0] * x + self.ecart[1] * y + self.ecart[2] * z;
        let recouvrement = ra + rb - q.abs();
        if recouvrement <= 1e-10 {
            return false;
        }
        // Une translation horizontale doit fermer toute la projection sur cet axe.
        let horizontal = self.m.hypot(x, z);
        let d = if horizontal > 1e-12 {
            recouvrement / horizontal
        } else {
            f64::INFINITY
        };
        if d < self.contact.profondeur {
            let signe = if q >= 0. { 1. } else { -1. };
            self.contact = Contact {
                nx: signe * x / horizontal,
                nz: signe * z / horizontal,
                profondeur: d,
            };
        }
        true
    }
    fn tous(&mut self) -> bool {
        let (o, ca, sa) = (self.o, self.ca, self.sa);
        self.axe(ca, 0., sa)
            && self.axe(-sa, 0., ca)
            && self.axe(0., 1., 0.)
            && o.axes.iter().all(|v| self.axe(v[0], v[1], v[2]))
            // Directions d'arêtes croisées avec les deux axes horizontaux de la caisse.
            && o.aretes.iter().all(|&[x, y, z]| {
                self.axe(y * sa, z * ca - x * sa, -y * ca)
                    && self.axe(y * ca, -z * sa - x * ca, y * sa)
            })
    }
}

fn tester_prisme(a: &Caisse, o: &Prisme, p: Vecteur, m: Moteur) -> Option<Contact> {
    if a.ymax <= o.min[1] || a.ymin >= o.max[1] {
        return None;
    }
    let (ca, sa) = (m.cos(a.angle), m.sin(a.angle));
    let rx = ca.abs() * a.hx + sa.abs() * a.hz;
    let rz = sa.abs() * a.hx + ca.abs() * a.hz;
    if a.x + rx <= o.min[0] || a.x - rx >= o.max[0] || a.z + rz <= o.min[2] || a.z - rz >= o.max[2]
    {
        return None;
    }
    let mut s = Separation {
        a,
        o,
        ca,
        sa,
        demi: (a.ymax - a.ymin) / 2.,
        ecart: [a.x - p[0], (a.ymin + a.ymax) / 2. - p[1], a.z - p[2]],
        contact: Contact {
            nx: 0.,
            nz: 0.,
            profondeur: f64::INFINITY,
        },
        m,
    };
    s.tous().then_some(s.contact)
}

fn borner(v: f64, a: f64, b: f64) -> f64 {
    max(a, min(b, v))
}

/// Contact d'une caisse avec un obstacle ; couvre aussi un rectangle entièrement contenu.
pub fn tester(a: &Caisse, o: &Objet, m: Moteur) -> Option<Contact> {
    let hors = a.ymax <= o.ymin || a.ymin >= o.ymax;
    match o.source {
        Source::Prisme { p, .. } => tester_prisme(a, o.prisme.as_deref()?, p, m),
        _ if hors => None,
        Source::Cercle { x, z, r, .. } => {
            let (ca, sa, dx, dz) = (m.cos(a.angle), m.sin(a.angle), x - a.x, z - a.z);
            let (x, z) = (dx * ca + dz * sa, -dx * sa + dz * ca);
            let mut nx = borner(x, -a.hx, a.hx) - x;
            let mut nz = borner(z, -a.hz, a.hz) - z;
            let d = m.hypot(nx, nz);
            if d >= r {
                return None;
            }
            let profondeur;
            if d > 1e-10 {
                nx /= d;
                nz /= d;
                profondeur = r - d;
            } else if a.hx - x.abs() < a.hz - z.abs() {
                (nx, nz) = (if x >= 0. { -1. } else { 1. }, 0.);
                profondeur = r + a.hx - x.abs();
            } else {
                (nx, nz) = (0., if z >= 0. { -1. } else { 1. });
                profondeur = r + a.hz - z.abs();
            }
            Some(Contact {
                nx: ca * nx - sa * nz,
                nz: sa * nx + ca * nz,
                profondeur,
            })
        }
        Source::Boite {
            x,
            z,
            angle,
            hx,
            hz,
            ..
        } => {
            let (ca, sa, dx, dz) = (m.cos(a.angle), m.sin(a.angle), x - a.x, z - a.z);
            let (cb, sb) = (m.cos(angle), m.sin(angle));
            let mut contact = Contact {
                nx: 0.,
                nz: 0.,
                profondeur: f64::INFINITY,
            };
            for (x, z) in [(ca, sa), (-sa, ca), (cb, sb), (-sb, cb)] {
                let ra = a.hx * (ca * x + sa * z).abs() + a.hz * (-sa * x + ca * z).abs();
                let rb = hx * (cb * x + sb * z).abs() + hz * (-sb * x + cb * z).abs();
                let q = -(dx * x + dz * z);
                let recouvrement = ra + rb - q.abs();
                if recouvrement <= 0. {
                    return None;
                }
                if recouvrement < contact.profondeur {
                    let signe = if q >= 0. { 1. } else { -1. };
                    contact = Contact {
                        nx: x * signe,
                        nz: z * signe,
                        profondeur: recouvrement,
                    };
                }
            }
            Some(contact)
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn mur(x: f64, hx: f64) -> Descripteur {
        let source = Source::Boite {
            x,
            z: 0.,
            ymin: 0.,
            ymax: 2.,
            angle: 0.,
            hx,
            hz: 1.,
        };
        Descripteur { genre: 0, source }
    }
    #[test]
    fn descripteurs_refuses() {
        // Vide, non fini, et 4098 cellules : les rangs suivants se resserrent.
        let liste = [
            mur(0., 0.),
            mur(f64::NAN, 1.),
            mur(8., 16. * 1024.),
            mur(40., 2.),
        ];
        let index = Index::creer(&liste, Moteur::V8X64);
        assert_eq!(index.objets.len(), 1);
        assert_eq!(index.cellule(2, 0), [0]);
        assert_eq!(index.cellule(2, -1), [0]);
        assert!(index.cellule(0, 0).is_empty());
    }
    #[test]
    fn sonde_geante_sans_boucle() {
        // L'original ne finit jamais au-delà de 2^53 : cx++ n'y change plus rien.
        let index = Index::creer(&[mur(0., 2.)], Moteur::V8X64);
        assert_eq!(index.sommet_proche(1e300, 0., 10.), f64::NEG_INFINITY);
        assert_eq!(index.sommet_proche(0., 0., 1e300), 2.);
        assert_eq!(index.sommet_proche(f64::NAN, 0., 10.), f64::NEG_INFINITY);
    }
}
