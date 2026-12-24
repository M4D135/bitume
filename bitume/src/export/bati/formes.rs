//! Formes du moteur de rendu, telles que `FRender.shared.geometry(false)` les range : huit primitives du cube unité,
//! puis les formes libres que les modules du décor enregistrent.
use super::super::outils::*;
use super::super::primitives::{biseau, boite, cylindre, sphere};
use crate::decor::noyau::Ressources;
use std::collections::HashMap;

/// Triangle sans normales fournies : celle de sa face, à ses trois sommets.
fn plat(t: &mut Vec<Triangle>, [a, b, c]: Face) {
    let n = croix(sous(b, a), sous(c, a));
    let l = longueur(n);
    let n = n.map(|v| v / if l == 0. || l.is_nan() { 1. } else { l });
    t.push([a, b, c, n, n, n]);
}
/// Oriente la face selon la normale de son premier sommet.
fn face(t: &mut Vec<Triangle>, [a, b, c]: Face, [na, nb, nc]: [V; 3]) {
    let n = croix(sous(b, a), sous(c, a));
    t.push(if scal(n, na) < 0. {
        [a, c, b, na, nc, nb]
    } else {
        [a, b, c, na, nb, nc]
    });
}

/// Houppier fermé et dissymétrique de 72 triangles, ramené au cube unité.
fn feuillage() -> Vec<Triangle> {
    const COTES: usize = 12;
    let mut points: Vec<V> = vec![[0.018, 0.5, -0.012]];
    for j in 1..4 {
        for i in 0..COTES {
            let u = i as f64 * PI * 2. / COTES as f64;
            let v = f64::from(j) * PI / 4.;
            let rayon =
                0.5 * pow(sin(v), 0.88) * (0.79 + 0.16 * cos(u * 3.) + 0.055 * sin(u * 5. + 0.7));
            let angle = u + 0.045 * sin(u * 2. + 1.);
            points.push([
                cos(angle) * rayon + 0.024 * cos(v),
                0.5 * cos(v),
                sin(angle) * rayon - 0.018 * cos(v),
            ]);
        }
    }
    points.push([-0.025, -0.5, 0.015]);
    for axe in 0..3 {
        let bas = points.iter().fold(f64::INFINITY, |m, p| min(m, p[axe]));
        let haut = points.iter().fold(f64::NEG_INFINITY, |m, p| max(m, p[axe]));
        for p in &mut points {
            p[axe] = (p[axe] - bas) / (haut - bas) - 0.5;
        }
    }
    let rang = |j: usize, i: usize| 1 + j * COTES + i % COTES;
    let mut faces = Vec::new();
    for i in 0..COTES {
        faces.push([0, rang(0, i + 1), rang(0, i)]);
        for j in 0..2 {
            faces.push([rang(j, i), rang(j, i + 1), rang(j + 1, i + 1)]);
            faces.push([rang(j, i), rang(j + 1, i + 1), rang(j + 1, i)]);
        }
        faces.push([points.len() - 1, rang(2, i), rang(2, i + 1)]);
    }
    let mut normales = vec![[0.; 3]; points.len()];
    for f in &mut faces {
        let [a, b, c] = f.map(|i| points[i]);
        let mut n = croix(sous(b, a), sous(c, a));
        let vers = (0..3).fold(0., |s, k| s + n[k] * (a[k] + b[k] + c[k]));
        if vers < 0. {
            f.swap(1, 2);
            n = n.map(|v| -v);
        }
        for &i in f.iter() {
            normales[i] = plus(normales[i], n);
        }
    }
    for n in &mut normales {
        let l = longueur(*n);
        *n = n.map(|v| v / if l == 0. || l.is_nan() { 1. } else { l });
    }
    let mut t = Vec::new();
    for f in faces {
        face(&mut t, f.map(|i| points[i]), f.map(|i| normales[i]));
    }
    t
}
fn octaedre() -> Vec<Triangle> {
    let mut t = Vec::new();
    for i in 0..4 {
        let (a, b) = (f64::from(i) * PI / 2., f64::from(i + 1) * PI / 2.);
        let p0 = [cos(a) * 0.5, 0., sin(a) * 0.5];
        let p1 = [cos(b) * 0.5, 0., sin(b) * 0.5];
        plat(&mut t, [[0., 0.5, 0.], p1, p0]);
        plat(&mut t, [[0., -0.5, 0.], p0, p1]);
    }
    t
}
fn anneau() -> Vec<Triangle> {
    const COTES: u32 = 24;
    const TUBE: u32 = 6;
    let tore = |u: f64, v: f64| {
        let r = 0.435 + 0.065 * cos(v);
        [r * cos(u), 0.065 * sin(v), r * sin(u)]
    };
    let normale = |u: f64, v: f64| [cos(v) * cos(u), sin(v), cos(v) * sin(u)];
    let mut t = Vec::new();
    for i in 0..COTES {
        for j in 0..TUBE {
            let a = f64::from(i) * PI * 2. / f64::from(COTES);
            let b = f64::from(i + 1) * PI * 2. / f64::from(COTES);
            let c = f64::from(j) * PI * 2. / f64::from(TUBE);
            let d = f64::from(j + 1) * PI * 2. / f64::from(TUBE);
            let coins = [(a, c), (b, c), (b, d), (a, d)];
            let p = coins.map(|(u, v)| tore(u, v));
            let n = coins.map(|(u, v)| normale(u, v));
            face(&mut t, [p[0], p[1], p[2]], [n[0], n[1], n[2]]);
            face(&mut t, [p[0], p[2], p[3]], [n[0], n[2], n[3]]);
        }
    }
    t
}
/// Prisme droit à base triangulaire : dessous, dos, pente, puis les deux flancs.
fn coin() -> Vec<Triangle> {
    let [a, b, c, d] = [
        [-0.5, -0.5, -0.5],
        [0.5, -0.5, -0.5],
        [0.5, -0.5, 0.5],
        [-0.5, -0.5, 0.5],
    ];
    let (e, f) = ([-0.5, 0.5, -0.5], [-0.5, 0.5, 0.5]);
    let pente = [
        std::f64::consts::FRAC_1_SQRT_2,
        std::f64::consts::FRAC_1_SQRT_2,
        0.,
    ];
    let mut t = Vec::new();
    for (points, n) in [
        ([a, b, c], [0., -1., 0.]),
        ([a, c, d], [0., -1., 0.]),
        ([a, e, f], [-1., 0., 0.]),
        ([a, f, d], [-1., 0., 0.]),
        ([b, e, f], pente),
        ([b, f, c], pente),
        ([a, b, e], [0., 0., -1.]),
        ([d, f, c], [0., 0., 1.]),
    ] {
        face(&mut t, points, [n; 3]);
    }
    t
}

/// Triangles de chaque forme, par nom.
#[derive(Clone, Debug, Default)]
pub struct Formes(HashMap<String, Vec<Triangle>>);
impl Formes {
    /// Primitives du moteur au palier fin, dans leur ordre d'origine.
    pub fn primitives() -> [(&'static str, Vec<Triangle>); 8] {
        [
            ("box", boite()),
            ("sphere", sphere()),
            ("foliage", feuillage()),
            ("cylinder", cylindre()),
            ("octa", octaedre()),
            ("ring", anneau()),
            ("bevel", biseau()),
            ("wedge", coin()),
        ]
    }
    /// Primitives et formes libres du décor : lieux, palmiers de l'ovale, îlots et îles de Marseille.
    pub fn du_decor(ressources: &Ressources) -> Self {
        let mut formes = HashMap::new();
        for (nom, triangles) in Self::primitives() {
            formes.insert(nom.to_owned(), triangles);
        }
        for (nom, triangles) in ressources.lieux.formes() {
            formes.insert((*nom).to_owned(), triangles.clone());
        }
        for (nom, triangles) in crate::decor::ovale::palmiers::formes(crate::circuit::Maths::V8) {
            formes.insert(nom.to_owned(), triangles);
        }
        for f in ressources.marseille.formes() {
            formes.insert(f.nom.clone(), f.triangles.clone());
        }
        Self(formes)
    }
    pub fn lire(&self, nom: &str) -> Option<&[Triangle]> {
        self.0.get(nom).map(Vec::as_slice)
    }
    /// Noms des formes, dans l'ordre alphabétique.
    pub fn noms(&self) -> Vec<&str> {
        let mut noms: Vec<&str> = self.0.keys().map(String::as_str).collect();
        noms.sort_unstable();
        noms
    }
}
