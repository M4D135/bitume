//! Palmiers et sous-bois de l'ovale, repris par les parcelles du corail. Tout tient dans le cube [−0,5 ; 0,5]³.
use crate::circuit::{Maths, max, min};
use crate::decor::Triangle;
use crate::decor::calcul::{PI, Vecteur, croix, moins};

/// Angle d'or arrondi de l'original.
const TOUR: f64 = 2.39996;

/// Finesse d'une couronne.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Niveau {
    /// Jeunesses et lointain.
    Mince,
    Simple,
    Riche,
}

fn pt(x: f64, y: f64, z: f64) -> Vecteur {
    [x, y, z].map(|v| max(-0.5, min(0.5, v)))
}
struct Faces {
    m: Maths,
    faces: Vec<Triangle>,
}
impl Faces {
    fn tri(&mut self, [a, b, c]: [Vecteur; 3], double: bool) {
        let n = croix(moins(b, a), moins(c, a));
        let l = self.m.norme(n);
        if l.is_nan() || l <= 1e-8 {
            return;
        }
        let n = n.map(|v| v / l);
        self.faces.push([a, b, c, n, n, n]);
        if double {
            let d = n.map(|v| -v);
            self.faces.push([c, b, a, d, d, d]);
        }
    }
    fn quad(&mut self, [a, b, c, d]: [Vecteur; 4], double: bool) {
        self.tri([a, b, c], double);
        self.tri([a, c, d], double);
    }
}

pub fn palmes(m: Maths, niveau: Niveau, variante: u32) -> Vec<Triangle> {
    let mut f = Faces {
        m,
        faces: Vec::new(),
    };
    let var = f64::from(variante);
    let riche = niveau == Niveau::Riche;
    // Le lointain garde les neuf paires de folioles du proche, réduites à leur pointe et à leur bord.
    let (frondes, paires, segments) = match niveau {
        Niveau::Mince => (6, 2, 1),
        Niveau::Simple => (11, 9, 3),
        Niveau::Riche => (11, 9, 6),
    };
    let (portee_foliole, demi_foliole) = if niveau == Niveau::Mince {
        (0.13, 0.022)
    } else {
        (0.14, 0.014)
    };
    for j in 0..frondes {
        let j = f64::from(j);
        let age = j / f64::from(frondes - 1);
        let angle = j * TOUR + 0.18 * m.sin(j * 3.17 + var * 0.7) + var * 2.094;
        let (co, si) = (m.cos(angle), m.sin(angle));
        let portee = 0.12 + 0.31 * age.sqrt() + 0.022 * m.sin(j * 1.8 + var * 1.3);
        let levee = 0.43 * m.puissance(1. - age, 2.);
        let chute = 0.06 + 0.34 * age + 0.05 * m.sin(j * 2.4 + var * 1.1);
        let arc = 0.10 + 0.14 * m.sin(age * PI);
        let derive = 0.044 * m.sin(j * 1.6 + var * 0.9);
        let pos = |t: f64, lat: f64, h: f64| {
            let d = t * portee;
            let y = 0.015 + t * levee + m.sin(t * PI) * arc - t * t * chute + h;
            let lat = lat + derive * t * t;
            pt(d * co - lat * si, y, d * si + lat * co)
        };
        for s in 0..segments {
            let t0 = f64::from(s) / f64::from(segments);
            let t1 = f64::from(s + 1) / f64::from(segments);
            let demi = |t: f64| (if riche { 0.014 } else { 0.018 }) * (1. - t * 0.75);
            let (w0, w1) = (demi(t0), demi(t1));
            let coins = [
                pos(t0, -w0, 0.),
                pos(t0, w0, 0.),
                pos(t1, w1, 0.),
                pos(t1, -w1, 0.),
            ];
            f.quad(coins, true);
        }
        for k in 0..paires {
            const DT: f64 = 0.028;
            let k = f64::from(k);
            let nombre = f64::from(paires);
            let t = 0.12 + (k / nombre) * 0.84;
            let env = m.sin(PI * ((k + 0.5) / nombre));
            let len = portee_foliole * (0.35 + 0.65 * env);
            let demi = demi_foliole * (0.45 + 0.55 * env);
            for sens in [-1., 1.] {
                let a = pos(t, sens * 0.004, 0.);
                let b = pos(min(1., t + DT), sens * 0.004, 0.);
                let balayage = 0.04 + 0.085 * (1. - age) + 0.03 * m.sin(j + k + var * 0.6);
                let pointe = pos(
                    min(1., t + balayage),
                    sens * len,
                    -len * (0.36 + 0.36 * age),
                );
                let bord = pos(t, sens * len * 0.40, -demi - len * 0.08);
                match niveau {
                    Niveau::Riche => {
                        let pli = pos(min(1., t + DT * 1.2), sens * len * 0.52, demi * 0.6);
                        f.tri([a, bord, pli], true);
                        f.tri([a, pli, b], true);
                        f.tri([bord, pointe, pli], true);
                    }
                    Niveau::Simple => f.tri([bord, pointe, b], true),
                    Niveau::Mince => f.tri([a, pointe, b], true),
                }
            }
        }
    }
    f.faces
}

/// Tronc courbe à bourrelets.
pub fn stipe(m: Maths, detail: bool, variante: u32) -> Vec<Triangle> {
    let mut f = Faces {
        m,
        faces: Vec::new(),
    };
    let (anneaux, cotes) = if detail { (14, 10) } else { (6, 6) };
    let courbure = 0.085 + 0.02 * f64::from(variante);
    let anneau = |i: u32| {
        let t = f64::from(i) / f64::from(anneaux);
        let bourrelet = match (detail, (i + variante) % 2) {
            (false, _) => 0.,
            (_, 0) => 0.032 * (1. - t * 0.45),
            _ => -0.022 * (1. - t * 0.45),
        };
        let rayon = 0.46 * (1. - t) + 0.27 * t + bourrelet;
        let y = -0.5 + t;
        (y, rayon, courbure * m.sin(PI * (y + 0.5)))
    };
    for i in 0..anneaux {
        let (bas, haut) = (anneau(i), anneau(i + 1));
        for c in 0..cotes {
            let angle = |c: u32| f64::from(c) / f64::from(cotes) * PI * 2.;
            let (a0, a1) = (angle(c), angle(c + 1));
            let coin =
                |(y, r, arc): (f64, f64, f64), a: f64| pt(arc + m.cos(a) * r, y, m.sin(a) * r);
            f.quad(
                [coin(bas, a0), coin(haut, a0), coin(haut, a1), coin(bas, a1)],
                false,
            );
        }
    }
    f.faces
}

/// Neuf rameaux de six feuilles. Au loin, chaque feuille perd son talon.
pub fn arbuste(m: Maths, detail: bool, variante: u32) -> Vec<Triangle> {
    let mut f = Faces {
        m,
        faces: Vec::new(),
    };
    for r in 0..9 {
        let a = f64::from(r) * TOUR + f64::from(variante) * 0.83;
        let (co, si) = (m.cos(a), m.sin(a));
        let port = f64::from((r + variante) % 3);
        let incl = 0.16 + port * 0.11;
        let h = 0.34 + port * 0.14;
        const W: f64 = 0.016;
        let tige = [
            pt(-W * si, -0.48, W * co),
            pt(W * si, -0.48, -W * co),
            pt(
                incl * co + W * 0.4 * si,
                -0.48 + h,
                incl * si - W * 0.4 * co,
            ),
            pt(
                incl * co - W * 0.4 * si,
                -0.48 + h,
                incl * si + W * 0.4 * co,
            ),
        ];
        f.quad(tige, true);
        for rang in 0..6 {
            const LONG: f64 = 0.15;
            const LARGE: f64 = 0.065;
            let part = f64::from(rang);
            let t = 0.35 + (part / 6.) * 0.65;
            let sens = if rang % 2 == 0 { 1. } else { -1. };
            let fa = a + sens * (0.7 + part * 0.25);
            let (fco, fsi) = (m.cos(fa), m.sin(fa));
            let (x, y, z) = (incl * t * co, -0.48 + h * t, incl * t * si);
            let talon = pt(x, y, z);
            let gauche = pt(
                x + LONG * 0.45 * fco - LARGE * fsi,
                y + 0.04,
                z + LONG * 0.45 * fsi + LARGE * fco,
            );
            let droite = pt(
                x + LONG * 0.45 * fco + LARGE * fsi,
                y + 0.04,
                z + LONG * 0.45 * fsi - LARGE * fco,
            );
            let pointe = pt(x + LONG * fco, y - 0.02, z + LONG * fsi);
            if detail {
                f.tri([talon, gauche, pointe], true);
                f.tri([talon, pointe, droite], true);
            } else {
                f.tri([gauche, pointe, droite], true);
            }
        }
    }
    f.faces
}

/// Formes de l'ovale, dans l'ordre d'enregistrement de l'original.
pub fn formes(m: Maths) -> [(&'static str, Vec<Triangle>); 6] {
    [
        ("alizes-palmes", palmes(m, Niveau::Riche, 0)),
        ("alizes-palmes-loin", palmes(m, Niveau::Simple, 0)),
        ("alizes-stipe", stipe(m, true, 0)),
        ("alizes-stipe-loin", stipe(m, false, 0)),
        ("alizes-arbuste", arbuste(m, true, 0)),
        ("alizes-arbuste-loin", arbuste(m, false, 0)),
    ]
}
